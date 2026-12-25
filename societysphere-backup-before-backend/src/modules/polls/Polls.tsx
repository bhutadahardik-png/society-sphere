import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { day } from '../../utils/format';
import { isPollFor, voterKey } from '../../utils/polls';
import { roles } from '../../routes/permissions';
import { useCtx, useRun } from '../shared/Resource';

export default function Polls() {
  const ctx = useCtx('polls');
  const { t, v, tx, num, date } = useLang();
  const run = useRun();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Row | null>(null);
  const manage = ctx.access === 'M';
  const key = voterKey(ctx.user);
  const polls = ctx.db.polls.filter((p) => manage || isPollFor(p, ctx.user));
  const audience = (to?: string) => (!to ? t('poll.everyone') : (roles as string[]).includes(to) ? v(to) : to);
  const targets = [...roles.map((r) => ({ value: r as string, label: v(r) })), ...ctx.db.flats.filter((f) => f.status === 'occupied').map((f) => ({ value: f.id, label: f.id }))];

  return (
    <>
      {manage && <div className="mb-3 flex justify-end"><Button onClick={() => setAdding(true)}><Plus className="size-4" />{t('add.polls')}</Button></div>}
      {!polls.length && <p className="card p-4 text-muted">{t('common.emptyTitle')}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {polls.map((poll) => {
          const votes = Object.values(poll.votes as Record<string, number>);
          const mine: number | undefined = key ? poll.votes[key] : undefined;
          const open = poll.closes >= day();
          const canVote = !!key && isPollFor(poll, ctx.user) && open && mine === undefined;
          return (
            <section key={poll.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold">{tx(poll.question)}</h2>
                {manage && <Button small variant="ghost" onClick={() => setRemoving(poll)} aria-label={t('common.delete')} title={t('common.delete')}><Trash2 className="size-4 text-danger" /></Button>}
              </div>
              <p className="mb-3 text-sm text-muted">{open ? t('poll.closes', { date: date(poll.closes) }) : t('poll.closed')} · {t('poll.total', { n: num(votes.length) })} · {t('poll.sentTo', { to: audience(poll.to) })}</p>
              <ul className="space-y-3">
                {(poll.options as Row['title'][]).map((option, i) => {
                  const count = votes.filter((x) => x === i).length;
                  const percent = votes.length ? Math.round((count / votes.length) * 100) : 0;
                  return (
                    <li key={i}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold">{tx(option)}{mine === i && ` ✓ ${t('poll.yours')}`}</span>
                        {canVote
                          ? <Button small variant="secondary" onClick={() => run(() => api.vote(poll.id, ctx.user, i), 'done.vote')}>{t('poll.vote')}</Button>
                          : <span>{num(count)} ({num(percent)}%)</span>}
                      </div>
                      {!canVote && <div className="mt-1 h-2 rounded bg-raised"><div className="h-2 rounded bg-primary" style={{ width: `${percent}%` }} /></div>}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      {adding && (
        <Modal wide title={t('add.polls')} onClose={() => setAdding(false)}>
          <FormBuilder onCancel={() => setAdding(false)}
            fields={[{ k: 'question', type: 'textarea' }, { k: 'option1' }, { k: 'option2' }, { k: 'option3', optional: true }, { k: 'closes', type: 'date' }, { k: 'to', type: 'select', options: targets, optional: true, label: 'poll.sendTo' }]}
            onSubmit={async ({ question, option1, option2, option3, closes, to }) => {
              const ok = await run(async () => {
                if (closes < day()) throw new Error('pastDate');
                await api.create('polls', { question, options: [option1, option2, option3].filter(Boolean), closes, to, by: ctx.user.role, date: day(), votes: {} });
              });
              if (ok) setAdding(false);
            }} />
        </Modal>
      )}
      {removing && (
        <ConfirmDialog danger message={t('common.confirmDelete', { id: removing.id })} onClose={() => setRemoving(null)}
          onConfirm={async () => { if (await run(() => api.remove('polls', removing.id), 'common.deleted')) setRemoving(null); }} />
      )}
    </>
  );
}
