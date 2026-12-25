import { Square, Volume2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useLang } from '../../hooks/useLang';
import { useSpeech } from '../../hooks/useSpeech';
import { readableText } from '../../utils/speech';

/** Reads every detail inside the target element in the selected language. */
export function ReadAloud({ target, className = 'border border-line bg-surface' }: { target: () => Element | null; className?: string }) {
  const { t, lang } = useLang();
  const toast = useToast();
  const { speak, stop, speaking, warning } = useSpeech(lang);
  const label = t(speaking ? 'assistant.stop' : 'assistant.readPage');
  return (
    <button type="button" data-no-speech aria-label={label} title={label} aria-pressed={speaking}
      onClick={() => {
        if (speaking) return stop();
        const element = target();
        if (warning) toast(t(warning), 'error');
        if (element) speak(readableText(element));
      }}
      className={`no-print grid size-11 shrink-0 place-items-center rounded-lg hover:bg-raised ${speaking ? 'text-danger' : 'text-primary'} ${className}`}>
      {speaking ? <Square className="size-5 fill-current" /> : <Volume2 className="size-5" />}
    </button>
  );
}
