import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, EmptyState } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { day } from '../../utils/format';
import { useCtx, useRun } from '../shared/Resource';

export default function Polls() {
  const ctx = useCtx('polls');
  const { t, tx, date, num } = useLang();
  const run = useRun();
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState<{ poll: Row; option?: number } | null>(null);
  const resident = ctx.user.role === 'resident';
  const add = ctx.access === 'M' && <Button onClick={() => setAdding(true)}><Plus className="size-4" />{t('add.polls')}</Button>;

  return (
    <>
      {add && <div className="mb-3 flex justify-end">{add}</div>}
      {!ctx.db.polls.length && <div className="card"><EmptyState action={add || undefined} /></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        {ctx.db.polls.map((poll) => {
          const total = poll.options.reduce((a: number, o: Row) => a + o.votes, 0);
          const open = poll.status === 'open' && poll.closes >= day();
          // One vote per flat.
          const voted = poll.voted.includes(ctx.user.flatId ?? ctx.user.id);
          return (
            <article key={poll.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-bold">{tx(poll.question)}</h2>
                <Badge status={open ? 'active' : 'closed'} />
              </div>
              <p className="mt-1 text-sm text-muted">{t('poll.closes', { date: date(poll.closes) })} · {t('poll.votes', { n: num(total) })}</p>
              <ul className="mt-4 space-y-3">
                {poll.options.map((o: Row, i: number) => {
                  const share = total ? Math.round((o.votes / total) * 100) : 0;
                  return (
                    <li key={i}>
                      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium">{tx(o.label)}</span>
                        <span className="flex items-center gap-2 text-muted">
                          {num(share)}%
                          {resident && open && !voted && <Button small variant="secondary" onClick={() => setPending({ poll, option: i })}>{t('a.vote')}</Button>}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-raised">
                        <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${share}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {resident && voted && <p className="mt-3 text-sm font-semibold text-success">{t('poll.voted')}</p>}
              {ctx.access === 'M' && open && <div className="mt-4 flex justify-end"><Button small variant="secondary" onClick={() => setPending({ poll })}>{t('a.closePoll')}</Button></div>}
            </article>
          );
        })}
      </div>

      {adding && (
        <Modal title={t('add.polls')} onClose={() => setAdding(false)}>
          <FormBuilder onCancel={() => setAdding(false)}
            fields={[{ k: 'question' }, { k: 'option1' }, { k: 'option2' }, { k: 'option3', optional: true }, { k: 'closes', type: 'date' }]}
            onSubmit={async (values) => {
              const ok = await run(async () => {
                if (values.closes < day()) throw new Error('pastDate');
                await api.create('polls', { question: values.question, closes: values.closes, status: 'open', voted: [], options: [values.option1, values.option2, values.option3].filter(Boolean).map((label) => ({ label, votes: 0 })) });
              });
              if (ok) setAdding(false);
            }} />
        </Modal>
      )}
      {pending && (
        <ConfirmDialog
          message={pending.option === undefined ? t('poll.confirmClose') : t('poll.confirmVote', { option: tx(pending.poll.options[pending.option].label) })}
          onClose={() => setPending(null)}
          onConfirm={async () => {
            const { poll, option } = pending;
            setPending(null);
            await run(() => api.update('polls', poll.id, option === undefined ? { status: 'closed' } : {
              voted: [...poll.voted, ctx.user.flatId ?? ctx.user.id],
              options: poll.options.map((o: Row, i: number) => (i === option ? { ...o, votes: o.votes + 1 } : o)),
            }), option === undefined ? 'common.saved' : 'done.vote');
          }} />
      )}
    </>
  );
}
