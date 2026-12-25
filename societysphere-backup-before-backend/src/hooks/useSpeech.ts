import { useCallback, useEffect, useState } from 'react';
import type { Lang } from '../types';
import { chunks } from '../utils/speech';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

/** Reads text aloud with the voices installed in the browser or device. */
export function useSpeech(lang: Lang) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => synth?.getVoices() ?? []);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!synth) return;
    const load = () => setVoices(synth.getVoices());
    load();
    synth.addEventListener('voiceschanged', load);
    return () => { synth.removeEventListener('voiceschanged', load); synth.cancel(); };
  }, []);

  const find = (code: string) => {
    const matches = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(code));
    return matches.find((v) => v.lang.endsWith('IN')) ?? matches[0];
  };
  const own = find(lang);
  // Marathi shares the Devanagari script, so a Hindi voice can read it if no Marathi voice exists.
  const voice = own ?? (lang === 'mr' ? find('hi') : undefined);
  const warning = !synth || (voices.length > 0 && !voice) ? 'assistant.noVoice' : !own && voice ? 'assistant.hindiVoice' : null;

  const stop = useCallback(() => { synth?.cancel(); setSpeaking(false); }, []);
  const speak = (text: string) => {
    if (!synth) return;
    synth.cancel();
    const parts = chunks(text);
    parts.forEach((part, i) => {
      const utterance = new SpeechSynthesisUtterance(part);
      utterance.lang = voice?.lang ?? `${lang}-IN`;
      if (voice) utterance.voice = voice;
      utterance.rate = 0.95;
      if (i === 0) utterance.onstart = () => setSpeaking(true);
      utterance.onerror = () => setSpeaking(false);
      if (i === parts.length - 1) utterance.onend = () => setSpeaking(false);
      synth.speak(utterance);
    });
    setSpeaking(parts.length > 0);
  };

  useEffect(() => stop, [lang, stop]);
  return { speak, stop, speaking, warning };
}
