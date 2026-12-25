import { AnimatePresence, motion } from 'motion/react';
import { Bot, Send, Square, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { useSpeech } from '../../hooks/useSpeech';
import { accessFor, roleSlug } from '../../routes/permissions';
import { useDb } from '../../services/store';
import { detectTopic, reply, TOPICS, type Topic } from '../../utils/assistant';

const NEEDS: Partial<Record<Topic, string>> = {
  dues: 'maintenance', visitors: 'visitors', complaints: 'complaints', expenses: 'finance', howComplaint: 'complaints', howPay: 'maintenance', howGuest: 'visitors',
};

export function Assistant() {
  const user = useAuth().user!;
  const db = useDb();
  const { t, lang, money, v, tx, date } = useLang();
  const { speak, stop, speaking, warning } = useSpeech(lang);
  const [open, setOpen] = useState(false);
  const [auto, setAuto] = useState(() => localStorage.getItem('ss.speak') !== 'off');
  const [input, setInput] = useState('');
  const [chat, setChat] = useState<{ question?: string; topic: Topic }[]>([]);
  const end = useRef<HTMLDivElement>(null);
  // Answers are worked out on each render, so they follow the selected language.
  const answer = (topic: Topic) => reply(topic, user, db, { t: (key, values) => String(t(key, values ?? {})), money, v, tx, date });
  const suggestions = TOPICS.filter((topic) => (!NEEDS[topic] || accessFor(user.role, NEEDS[topic]!)) && !(topic === 'howPay' && user.role !== 'resident') && !(['howGuest', 'howComplaint'].includes(topic) && !['resident', 'watchman', 'secretary'].includes(user.role)) && !(topic === 'howComplaint' && user.role === 'watchman'));

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat, open]);

  const ask = (topic: Topic, question?: string) => {
    setChat((c) => [...c.slice(-19), { question, topic }]);
    if (auto) speak(answer(topic).text);
  };
  const toggleAuto = () => {
    localStorage.setItem('ss.speak', auto ? 'off' : 'on');
    if (auto) stop();
    setAuto(!auto);
  };
  const close = () => { stop(); setOpen(false); };

  return (
    <div className="no-print">
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={t('assistant.open')} title={t('assistant.open')} className="fixed right-4 bottom-4 z-40 grid size-14 place-items-center rounded-full bg-primary text-on-primary shadow-lg transition hover:scale-105">
          <Bot className="size-7" />
        </button>
      )}
      <AnimatePresence>
        {open && (
          <motion.section role="dialog" aria-label={t('assistant.title')} onKeyDown={(e) => e.key === 'Escape' && close()}
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
            className="card fixed inset-x-2 bottom-2 z-40 flex h-[min(560px,85vh)] flex-col shadow-2xl sm:right-4 sm:bottom-4 sm:left-auto sm:w-96">
            <header className="flex items-center gap-2 border-b border-line p-3">
              <Bot className="size-6 text-primary" />
              <h2 className="mr-auto font-bold">{t('assistant.title')}</h2>
              {speaking && <button type="button" onClick={stop} aria-label={t('assistant.stop')} title={t('assistant.stop')} className="rounded-lg p-2 text-danger hover:bg-raised"><Square className="size-5 fill-current" /></button>}
              <button type="button" onClick={toggleAuto} aria-pressed={auto} aria-label={t('assistant.speaker')} title={t(auto ? 'assistant.speakOn' : 'assistant.speakOff')} className={`rounded-lg p-2 hover:bg-raised ${auto ? 'text-primary' : 'text-muted'}`}>
                {auto ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
              </button>
              <button type="button" onClick={close} aria-label={t('common.close')} className="rounded-lg p-2 text-muted hover:bg-raised"><X className="size-5" /></button>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm" aria-live="polite">
              <p className="rounded-xl bg-raised p-3">{t('assistant.hint')}</p>
              {warning && <p className="rounded-xl bg-warning/12 p-3 text-warning">{t(warning)}</p>}
              {chat.map((message, i) => {
                const { text, module } = answer(message.topic);
                return (
                  <div key={i} className="space-y-2">
                    <p className="ml-auto w-fit max-w-[85%] rounded-xl bg-primary px-3 py-2 text-on-primary">{message.question ?? t(`assistant.q_${message.topic}`)}</p>
                    <div className="w-fit max-w-[90%] rounded-xl bg-raised px-3 py-2">
                      <p data-testid="answer">{text}</p>
                      <div className="mt-1 flex items-center gap-3">
                        <button type="button" onClick={() => speak(text)} className="inline-flex min-h-8 items-center gap-1 font-semibold text-primary"><Volume2 className="size-4" />{t('assistant.listen')}</button>
                        {module && <Link to={`/${roleSlug[user.role]}/${module}`} onClick={close} className="font-semibold text-primary">{t('common.open')}</Link>}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={end} />
            </div>

            <div className="flex gap-2 overflow-x-auto border-t border-line p-2">
              {suggestions.map((topic) => <button key={topic} type="button" onClick={() => ask(topic)} className="min-h-9 shrink-0 rounded-full border border-line px-3 text-sm hover:border-primary">{t(`assistant.q_${topic}`)}</button>)}
            </div>
            <form className="flex gap-2 p-2 pt-0" onSubmit={(e) => { e.preventDefault(); const q = input.trim(); if (q) { ask(detectTopic(q), q); setInput(''); } }}>
              <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('assistant.placeholder')} aria-label={t('assistant.placeholder')} className="input" />
              <button type="submit" aria-label={t('assistant.send')} className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-on-primary"><Send className="size-5" /></button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
