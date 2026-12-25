import { Plus, Send } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, StatCard, SuccessTick, Tabs } from '../../components/common/ui';
import { FormBuilder, type Field } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import { roleSlug } from '../../routes/permissions';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { day } from '../../utils/format';
import { canSeeComplaint, isAboutUser, isCcSecretary } from '../../utils/reminders';
import { ComplaintProgress, FLOW, MiniProgress } from './Progress';
import { useColumns } from '../shared/cells';
import { useCtx, useRun } from '../shared/Resource';

/** Who a complaint can be addressed to. Nobody is offered their own role. */
const RECIPIENTS = ['secretary', 'treasurer', 'committee', 'watchman'];
const CATEGORIES = ['plumbing', 'electrical', 'lift', 'cleaning', 'security', 'other'];
/** A complaint can also be about a person. Staff are not offered their own role. */
const categoriesFor = (role: string) => [...['watchman', 'secretary', 'committee', 'treasurer', 'resident'].filter((r) => r === 'resident' || r !== role), ...CATEGORIES];

/** Asked only when the complaint is about a resident. */
const aboutFlatField = (flats: Row[], ownFlat?: string): Field => ({
  k: 'aboutFlat', type: 'select', showIf: { k: 'category', value: 'resident' },
  options: flats.filter((f) => f.status === 'occupied' && f.id !== ownFlat).map((f) => ({ value: f.id, label: f.ownerName ? `${f.id} – ${f.ownerName}` : f.id })),
});

/** Shown after sending: who has been told. */
function SentNotice({ row, onClose }: { row: Row; onClose: () => void }) {
  const { t, v } = useLang();
  const told = api.complaintRecipients(row);
  return (
    <Modal title={t('complaint.sentTitle')} onClose={onClose}>
      <SuccessTick message={t('complaint.sentTo', { names: told.roles.map((r) => (r === 'resident' ? `${v(r)} ${row.flatId}` : r === 'secretary' && isCcSecretary(row) ? `${v(r)} (CC)` : v(r))).join(', ') })} />
      {(told.aboutRole || told.aboutFlat) && (
        <p className="mb-3 text-center text-sm">{t('complaint.alsoTold', { name: told.aboutRole ? v(told.aboutRole) : told.aboutFlat })}</p>
      )}
      <div className="flex justify-center"><Button onClick={onClose}>{t('common.close')}</Button></div>
    </Modal>
  );
}

/**
 * The watchman's or treasurer's own complaint. The flat is stored as `aboutFlat`, not `flatId`,
 * so it is listed for the reported member only under "About me".
 */
export function StaffReport({ onClose }: { onClose: () => void }) {
  const { db, user } = useCtx('complaints');
  const { t, v } = useLang();
  const run = useRun();
  const toSecretary = user.role === 'watchman';
  const [sent, setSent] = useState<Row | null>(null);
  const fields: Field[] = [
    ...(toSecretary ? [] : [{ k: 'to', type: 'select', options: RECIPIENTS.filter((r) => r !== user.role && !(user.role === 'treasurer' && r === 'committee')).map((value) => ({ value, label: v(value) })) } as Field]),
    { k: 'title' },
    { k: 'category', type: 'select', options: categoriesFor(user.role).map((value) => ({ value, label: v(value) })) },
    aboutFlatField(db.flats),
    { k: 'priority', type: 'select', options: ['low', 'medium', 'high'].map((value) => ({ value, label: v(value) })) },
    { k: 'description', type: 'textarea' },
    { k: 'beforePhoto', type: 'photo', optional: true },
  ];
  if (sent) return <SentNotice row={sent} onClose={onClose} />;
  return (
    <Modal wide title={t(toSecretary ? 'complaint.toSecretary' : 'add.complaints')} onClose={onClose}>
      <FormBuilder fields={fields} onCancel={onClose} submitLabel={t('common.submit')}
        onSubmit={async (values) => {
          await run(async () => setSent(await api.raiseComplaint({ ...values, ...(toSecretary && { to: 'secretary' }), flatId: '', raisedBy: user.role })), 'done.complaint');
        }} />
    </Modal>
  );
}

export default function Complaints() {
  const ctx = useCtx('complaints');
  const { t, v, tx } = useLang();
  const run = useRun();
  const { columns } = useColumns();
  const navigate = useNavigate();
  const { id } = useParams();
  const [adding, setAdding] = useState(false);
  const [sent, setSent] = useState<Row | null>(null);
  const [tab, setTab] = useState('list');
  const [openId, setOpenId] = useState<string | null>(null);
  const [forward, setForward] = useState<Row | null>(null);
  const [step, setStep] = useState<'resolve' | 'close' | 'reopen' | 'start' | null>(null);
  const role = ctx.user.role;

  const rows = ctx.db.complaints.filter((c) => canSeeComplaint(c, ctx.user));
  const aboutMe = ctx.db.complaints.filter((c) => isAboutUser(c, ctx.user));
  const handler = ctx.access === 'M';
  const open = [...rows, ...aboutMe].find((r) => r.id === (openId ?? id));
  // Closed complaints leave the working lists and are kept in History.
  const live = (list: Row[]) => list.filter((r) => r.status !== 'closed');
  const past = [...new Set([...rows, ...aboutMe])].filter((r) => r.status === 'closed');
  const shown = tab === 'history' ? past : live(tab === 'aboutMe' ? aboutMe : rows);
  // Nobody works on a complaint that is about themselves.
  const mine = !!open && isAboutUser(open, ctx.user);
  const count = (...s: string[]) => rows.filter((r) => s.includes(r.status)).length;
  /** Who made the complaint: a member's flat and name, or the staff role. */
  const complainant = (row: Row) => {
    if (row.raisedBy && row.raisedBy !== 'resident') return v(row.raisedBy);
    const owner = ctx.db.flats.find((f) => f.id === row.flatId)?.ownerName;
    return row.flatId ? [row.flatId, owner && tx(owner)].filter(Boolean).join(' – ') : '—';
  };
  const from = { k: 'complainant', text: complainant, render: complainant };
  const close = () => { setOpenId(null); setStep(null); if (id) navigate(`/${roleSlug[role]}/complaints`); };

  const opts = (list: string[]) => list.map((value) => ({ value, label: v(value) }));
  const fields: Field[] = [
    // A committee member's own complaint goes to the secretary, who places it before the committee.
    ...(role === 'committee' ? [] : [{ k: 'to', type: 'select', options: opts([...RECIPIENTS.filter((r) => r !== role), ...(role === 'secretary' ? ['resident'] : [])]) } as Field]),
    // The secretary can write to one flat's resident.
    ...(role === 'secretary' ? [{ k: 'toFlat', label: 'f.flatId', type: 'select', showIf: { k: 'to', value: 'resident' }, options: ctx.db.flats.filter((f) => f.status === 'occupied').map((f) => ({ value: f.id, label: f.ownerName ? `${f.id} – ${tx(f.ownerName)}` : f.id })) } as Field] : []),
    { k: 'title' },
    { k: 'category', type: 'select', options: opts(categoriesFor(role)) },
    aboutFlatField(ctx.db.flats, ctx.user.flatId),
    { k: 'priority', type: 'select', options: opts(['low', 'medium', 'high']) },
    ...(handler && role !== 'secretary' ? [{ k: 'flatId', type: 'select', options: ctx.db.flats.map((f) => ({ value: f.id, label: f.id })), optional: true } as Field] : []),
    { k: 'description', type: 'textarea' },
    { k: 'beforePhoto', type: 'photo', optional: true },
  ];
  const staff = role === 'watchman' || role === 'treasurer';
  const raise = (
    <Button onClick={() => setAdding(true)}><Plus className="size-4" />{t('add.complaints')}</Button>
  );
  // The watchman and treasurer act only on complaints addressed to them.
  const canWork = !mine && (handler || (staff && open?.to === role));
  const canForward = (row: Row) => role === 'watchman' && row.to === 'watchman' && row.category !== 'secretary' && !['resolved', 'closed'].includes(row.status);
  const move = async (status: string, patch: Record<string, unknown> = {}) => {
    if (await run(() => api.setComplaintStatus(open!, status, patch, role), 'done.status')) setStep(null);
  };

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label={t('s.total')} value={live(rows).length} />
        <StatCard index={1} label={t('s.open')} value={count('open')} />
        <StatCard index={2} label={t('s.inProgress')} value={count('in_progress')} />
        <StatCard index={3} label={t('s.resolved')} value={count('resolved')} />
      </div>
      <div className="mb-3 flex justify-end">{raise}</div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'list', label: t('nav.complaints') }, { id: 'aboutMe', label: `${t('complaint.aboutMe')} (${live(aboutMe).length})` }, { id: 'history', label: `${t('complaint.history')} (${past.length})` }]} />
      <DataTable
        key={tab}
        rows={shown}
        columns={[...columns(['title']), from, ...columns(['to', 'category', 'priority']), { ...columns(['status'])[0], render: (row) => <MiniProgress status={row.status} /> }, ...columns(['date'])]}
        filter={tab === 'history' ? undefined : { k: 'status', options: opts(FLOW.filter((s) => s !== 'closed')) }}
        emptyAction={tab === 'list' ? raise : undefined}
        actions={(row) => (
          <>
            <Button small variant="secondary" onClick={() => setOpenId(row.id)}>{t('common.view')}</Button>
            {tab === 'list' && canForward(row) && <Button small onClick={() => setForward(row)}><Send className="size-4" />{t('a.toSecretary')}</Button>}
          </>
        )}
      />

      {adding && staff && <StaffReport onClose={() => setAdding(false)} />}
      {adding && !staff && (
        <Modal wide title={t('add.complaints')} onClose={() => setAdding(false)}>
          <FormBuilder fields={fields} onCancel={() => setAdding(false)} submitLabel={t('common.submit')}
            onSubmit={async ({ toFlat, ...values }) => {
              const ok = await run(async () => setSent(await api.raiseComplaint({ flatId: toFlat ?? ctx.user.flatId, raisedBy: role, ...values, ...(role === 'committee' && { to: 'secretary' }) })), 'done.complaint');
              if (ok) setAdding(false);
            }} />
        </Modal>
      )}

      {sent && <SentNotice row={sent} onClose={() => setSent(null)} />}

      {open && (
        <Modal wide title={`${open.id} – ${tx(open.title)}`} onClose={close}>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-3 text-sm">
              <p>{tx(open.description)}</p>
              <p><b>{t('f.complainant')}:</b> {complainant(open)}</p>
              <p className="text-muted">{t('f.to')}: {v(open.to ?? 'committee')}{isCcSecretary(open) && ` · CC: ${v('secretary')}`} · {t('f.flatId')}: {open.flatId || '—'} · {v(open.category)} · {v(open.priority)}</p>
              {open.aboutFlat && <p><b>{t('f.aboutFlat')}:</b> {[open.aboutFlat, tx(ctx.db.flats.find((f) => f.id === open.aboutFlat)?.ownerName ?? '')].filter(Boolean).join(' – ')}</p>}
              {open.forwardedBy && <p className="font-semibold text-primary">{t('complaint.forwarded')}</p>}
              {open.workNote && <p><b>{t('f.workNote')}:</b> {tx(open.workNote)}</p>}
              <div className="flex gap-3">
                {(['beforePhoto', 'afterPhoto'] as const).map((k) => open[k] && (
                  <figure key={k}><img src={open[k]} alt={t(`f.${k}`)} className="h-28 rounded-lg object-cover" /><figcaption className="text-xs text-muted">{t(`f.${k}`)}</figcaption></figure>
                ))}
              </div>
            </div>
            <ComplaintProgress key={open.id} row={open} onUpdate={mine ? undefined : (note) => run(() => api.addComplaintUpdate(open, note, role), 'done.update')} />
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {canForward(open) && <Button variant="secondary" onClick={() => setForward(open)}><Send className="size-4" />{t('a.toSecretary')}</Button>}
            {canWork && open.status === 'open' && <Button onClick={() => (role === 'secretary' ? setStep('start') : move('in_progress'))}>{t('a.start')}</Button>}
            {canWork && open.status === 'in_progress' && <Button onClick={() => setStep('resolve')}>{t('a.complete')}</Button>}
            {!mine && (role === 'resident' || handler || open.raisedBy === role) && open.status === 'resolved' && (
              <><Button variant="secondary" onClick={() => setStep('reopen')}>{t('a.reopen')}</Button><Button onClick={() => setStep('close')}>{t('a.closeComplaint')}</Button></>
            )}
          </div>
        </Modal>
      )}

      {open && step === 'resolve' && (
        <Modal title={t('a.complete')} onClose={() => setStep(null)}>
          <FormBuilder onCancel={() => setStep(null)}
            fields={[{ k: 'workNote', type: 'textarea' }, { k: 'afterPhoto', type: 'photo', optional: true }]}
            onSubmit={(values) => move('resolved', values)} />
        </Modal>
      )}
      {open && role === 'secretary' && (step === 'start' || step === 'close' || step === 'reopen') && (
        <Modal title={t(step === 'start' ? 'a.start' : step === 'close' ? 'a.closeComplaint' : 'a.reopen')} onClose={() => setStep(null)}>
          <FormBuilder onCancel={() => setStep(null)} submitLabel={t('common.confirm')} fields={[{ k: 'remark', type: 'textarea', optional: true }]}
            onSubmit={(values) => move(step === 'start' ? 'in_progress' : step === 'close' ? 'closed' : 'open', values)} />
        </Modal>
      )}
      {open && role !== 'secretary' && (step === 'close' || step === 'reopen') && (
        <ConfirmDialog message={t(step === 'close' ? 'complaint.confirmClose' : 'complaint.confirmReopen')} onClose={() => setStep(null)} onConfirm={() => move(step === 'close' ? 'closed' : 'open')} />
      )}
      {forward && (
        <ConfirmDialog message={t('complaint.confirmForward')} onClose={() => setForward(null)}
          onConfirm={async () => { const row = forward; setForward(null); await run(() => api.forwardComplaint(row), 'done.forwarded'); }} />
      )}
    </>
  );
}
