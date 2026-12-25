import { CheckCheck, CircleDot, Lock, Send, Wrench, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Badge, Button } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import type { Row } from '../../types';
import { day } from '../../utils/format';

export const FLOW = ['open', 'in_progress', 'resolved', 'closed'];
const ICONS: LucideIcon[] = [CircleDot, Wrench, CheckCheck, Lock];
/** Days allowed to resolve a complaint of each priority. */
const TARGET: Record<string, number> = { high: 1, medium: 3, low: 7 };

const percent = (status: string) => ((FLOW.indexOf(status) + 1) / FLOW.length) * 100;

/** Small bar under the status in the complaint list. */
export function MiniProgress({ status }: { status: string }) {
  return (
    <span className="inline-block">
      <Badge status={status} />
      <span className="mt-1 flex gap-0.5" aria-hidden="true">
        {FLOW.map((s, i) => <span key={s} className={`h-1 w-4 rounded-full ${i <= FLOW.indexOf(status) ? 'bg-primary' : 'bg-line'}`} />)}
      </span>
    </span>
  );
}

export function ComplaintProgress({ row, onUpdate }: { row: Row; onUpdate?: (note: string) => Promise<boolean> }) {
  const { t, v, tx, date } = useLang();
  const [note, setNote] = useState('');
  const history: Row[] = row.history ?? [{ status: 'open', date: row.date }];
  const at = FLOW.indexOf(row.status);
  const stepEntry = (status: string) => [...history].reverse().find((h) => h.status === status && h.kind !== 'update');

  const done = at >= 2;
  const end = (done && stepEntry('resolved')?.date) || day();
  const age = Math.max(0, Math.round((Date.parse(end) - Date.parse(row.date)) / 86_400_000));
  const target = TARGET[row.priority] ?? 3;
  const late = age > target;
  const who = (h: Row) => [h.by && v(h.by), date(h.date), h.time].filter(Boolean).join(' · ');

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          <span>{t('flow.progress', { percent: percent(row.status) })}</span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${late ? 'bg-danger text-surface' : 'bg-success/15 text-success'}`}>{t(late ? 'flow.overdue' : 'flow.onTime')}</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuenow={percent(row.status)} aria-valuemin={0} aria-valuemax={100}>
          <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${percent(row.status)}%` }} transition={{ duration: 0.7 }} />
        </div>
        <p className="mt-1 text-xs text-muted">{t('flow.age', { days: age })} · {t('flow.target', { days: target })}</p>
      </div>

      <ol>
        {FLOW.map((status, i) => {
          const Icon = ICONS[i];
          const entry = i <= at ? stepEntry(status) : undefined;
          const current = i === at;
          return (
            <li key={status} className="relative flex gap-3 pb-4 last:pb-0" aria-current={current ? 'step' : undefined}>
              {i < FLOW.length - 1 && <span className={`absolute top-9 bottom-0 left-[17px] w-0.5 ${i < at ? 'bg-primary' : 'bg-line'}`} />}
              <span className="relative grid size-9 shrink-0 place-items-center">
                {current && status !== 'closed' && <span className="absolute inset-0 animate-ping rounded-full bg-primary/30 motion-reduce:hidden" />}
                <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ delay: i * 0.1 }}
                  className={`relative grid size-9 place-items-center rounded-full ${i <= at ? 'bg-primary text-on-primary' : 'bg-raised text-muted'}`}><Icon className="size-4" /></motion.span>
              </span>
              <div className="min-w-0 pt-1">
                <p className={i <= at ? 'font-semibold' : 'text-muted'}>{v(status)}{current && <span className="ml-2 text-xs font-bold text-primary">{t('flow.current')}</span>}</p>
                <p className="text-xs text-muted">{entry ? who(entry) : t('flow.waiting')}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div>
        <h3 className="mb-2 font-bold">{t('flow.activity')}</h3>
        <ul className="max-h-40 space-y-2 overflow-y-auto">
          {[...history].reverse().map((h, i) => (
            <li key={i} className="rounded-lg bg-raised p-2.5 text-sm">
              <p>{h.note ? tx(h.note) : v(h.status)}</p>
              <p className="text-xs text-muted">{who(h)}</p>
            </li>
          ))}
        </ul>
        {onUpdate && row.status !== 'closed' && (
          <form className="mt-2 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (note.trim() && await onUpdate(note.trim())) setNote(''); }}>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} aria-label={t('flow.write')} placeholder={t('flow.write')} className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-sm" />
            <Button small type="submit" disabled={!note.trim()}><Send className="size-4" />{t('flow.post')}</Button>
          </form>
        )}
      </div>
    </div>
  );
}
