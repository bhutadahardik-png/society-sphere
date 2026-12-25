import { motion } from 'motion/react';
import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, StatCard } from '../../components/common/ui';
import { FormBuilder, type Field } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import { roleSlug } from '../../routes/permissions';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { day } from '../../utils/format';
import { useColumns } from '../shared/cells';
import { useCtx, useRun } from '../shared/Resource';

const FLOW = ['open', 'assigned', 'in_progress', 'resolved', 'closed'];
const CATEGORIES = ['plumbing', 'electrical', 'lift', 'cleaning', 'security', 'other'];

function Timeline({ row }: { row: Row }) {
  const { v, date } = useLang();
  const at = FLOW.indexOf(row.status);
  return (
    <ol className="space-y-3">
      {FLOW.map((status, i) => {
        const entry = [...(row.history ?? [])].reverse().find((h: Row) => h.status === status);
        const done = i <= at;
        return (
          <li key={status} className="flex items-center gap-3" aria-current={i === at ? 'step' : undefined}>
            <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ delay: i * 0.08 }}
              className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? 'bg-primary text-on-primary' : 'bg-raised text-muted'}`}>
              {done ? <Check className="size-4" /> : i + 1}
            </motion.span>
            <span className={done ? 'font-semibold' : 'text-muted'}>{v(status)}</span>
            {entry && <span className="ml-auto text-sm text-muted">{date(entry.date)}</span>}
          </li>
        );
      })}
    </ol>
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
  const [openId, setOpenId] = useState<string | null>(null);
  const [step, setStep] = useState<'assign' | 'resolve' | 'close' | 'reopen' | null>(null);
  const role = ctx.user.role;

  const rows = ctx.db.complaints.filter((c) => (role === 'resident' ? c.flatId === ctx.user.flatId : role === 'staff' ? c.assignedTo === ctx.user.name : true));
  const open = rows.find((r) => r.id === (openId ?? id));
  const count = (...s: string[]) => rows.filter((r) => s.includes(r.status)).length;
  const close = () => { setOpenId(null); setStep(null); if (id) navigate(`/${roleSlug[role]}/complaints`); };

  const opts = (list: string[]) => list.map((value) => ({ value, label: v(value) }));
  const fields: Field[] = [
    { k: 'title' },
    { k: 'category', type: 'select', options: opts(CATEGORIES) },
    { k: 'priority', type: 'select', options: opts(['low', 'medium', 'high']) },
    ...(role === 'admin' ? [{ k: 'flatId', type: 'select', options: ctx.db.flats.map((f) => ({ value: f.id, label: f.id })) } as Field] : []),
    { k: 'description', type: 'textarea' },
    { k: 'beforePhoto', type: 'photo', optional: true },
  ];
  const raise = (role === 'resident' || role === 'admin') && (
    <Button onClick={() => setAdding(true)}><Plus className="size-4" />{t('add.complaints')}</Button>
  );
  const move = async (status: string, patch: Record<string, unknown> = {}) => {
    if (await run(() => api.setComplaintStatus(open!, status, patch), 'done.status')) setStep(null);
  };

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label={t('s.total')} value={rows.length} />
        <StatCard index={1} label={t('s.open')} value={count('open', 'assigned')} />
        <StatCard index={2} label={t('s.inProgress')} value={count('in_progress')} />
        <StatCard index={3} label={t('s.resolved')} value={count('resolved', 'closed')} />
      </div>
      {raise && <div className="mb-3 flex justify-end">{raise}</div>}
      <DataTable
        rows={rows}
        columns={columns(['title', 'flatId', 'category', 'priority', 'status', 'date'])}
        filter={{ k: 'status', options: opts(FLOW) }}
        emptyAction={raise || undefined}
        actions={(row) => <Button small variant="secondary" onClick={() => setOpenId(row.id)}>{t('common.view')}</Button>}
      />

      {adding && (
        <Modal wide title={t('add.complaints')} onClose={() => setAdding(false)}>
          <FormBuilder fields={fields} onCancel={() => setAdding(false)} submitLabel={t('common.submit')}
            onSubmit={async (values) => {
              const ok = await run(async () => {
                await api.create('complaints', { flatId: ctx.user.flatId, ...values, status: 'open', assignedTo: '', date: day(), history: [{ status: 'open', date: day() }] });
                api.notify('admin', 'newComplaint', 'complaints');
              }, 'done.complaint');
              if (ok) setAdding(false);
            }} />
        </Modal>
      )}

      {open && (
        <Modal wide title={`${open.id} – ${tx(open.title)}`} onClose={close}>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-3 text-sm">
              <p>{tx(open.description)}</p>
              <p className="text-muted">{t('f.flatId')}: {open.flatId} · {v(open.category)} · {v(open.priority)}</p>
              <p className="text-muted">{t('f.assignedTo')}: {open.assignedTo || '—'}</p>
              {open.workNote && <p><b>{t('f.workNote')}:</b> {tx(open.workNote)}</p>}
              {open.materials && <p><b>{t('f.materials')}:</b> {tx(open.materials)}</p>}
              <div className="flex gap-3">
                {(['beforePhoto', 'afterPhoto'] as const).map((k) => open[k] && (
                  <figure key={k}><img src={open[k]} alt={t(`f.${k}`)} className="h-28 rounded-lg object-cover" /><figcaption className="text-xs text-muted">{t(`f.${k}`)}</figcaption></figure>
                ))}
              </div>
            </div>
            <Timeline row={open} />
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {role === 'admin' && ['open', 'assigned'].includes(open.status) && <Button onClick={() => setStep('assign')}>{t('a.assign')}</Button>}
            {role === 'staff' && open.status === 'assigned' && <Button onClick={() => move('in_progress')}>{t('a.start')}</Button>}
            {role === 'staff' && open.status === 'in_progress' && <Button onClick={() => setStep('resolve')}>{t('a.complete')}</Button>}
            {(role === 'resident' || role === 'admin') && open.status === 'resolved' && (
              <><Button variant="secondary" onClick={() => setStep('reopen')}>{t('a.reopen')}</Button><Button onClick={() => setStep('close')}>{t('a.closeComplaint')}</Button></>
            )}
          </div>
        </Modal>
      )}

      {open && step === 'assign' && (
        <Modal title={t('a.assign')} onClose={() => setStep(null)}>
          <FormBuilder initial={open} onCancel={() => setStep(null)}
            fields={[{ k: 'assignedTo', type: 'select', options: ctx.db.staff.filter((s) => s.status === 'active' && s.job !== 'security').map((s) => ({ value: s.name, label: `${s.name} (${v(s.job)})` })) }]}
            onSubmit={(values) => move('assigned', values)} />
        </Modal>
      )}
      {open && step === 'resolve' && (
        <Modal title={t('a.complete')} onClose={() => setStep(null)}>
          <FormBuilder onCancel={() => setStep(null)}
            fields={[{ k: 'workNote', type: 'textarea' }, { k: 'materials', optional: true }, { k: 'afterPhoto', type: 'photo', optional: true }]}
            onSubmit={(values) => move('resolved', values)} />
        </Modal>
      )}
      {open && (step === 'close' || step === 'reopen') && (
        <ConfirmDialog message={t(step === 'close' ? 'complaint.confirmClose' : 'complaint.confirmReopen')} onClose={() => setStep(null)} onConfirm={() => move(step === 'close' ? 'closed' : 'open', step === 'reopen' ? { assignedTo: '' } : {})} />
      )}
    </>
  );
}
