import { motion } from 'motion/react';
import { Plus, Printer, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Button, StatCard, SuccessTick } from '../../components/common/ui';
import { FormBuilder, type Field } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { clock, day } from '../../utils/format';
import { useColumns } from '../shared/cells';
import { useCtx, useRun } from '../shared/Resource';

const TYPES = ['guest', 'delivery', 'cab', 'service', 'emergency'];

export default function Visitors() {
  const ctx = useCtx('visitors');
  const { t, v, date } = useLang();
  const run = useRun();
  const { columns } = useColumns();
  const [adding, setAdding] = useState(false);
  const [pass, setPass] = useState<Row | null>(null);
  const [verify, setVerify] = useState<Row | null>(null);
  const [code, setCode] = useState('');
  const [verified, setVerified] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [confirm, setConfirm] = useState<{ row: Row; status: 'exited' | 'denied' | 'inside' } | null>(null);
  const guard = ctx.user.role === 'security';
  const resident = ctx.user.role === 'resident';

  const rows = ctx.db.visitors.filter((r) => !resident || r.flatId === ctx.user.flatId);
  const fields: Field[] = [
    { k: 'name' },
    { k: 'phone', type: 'tel' },
    { k: 'visitorType', type: 'select', options: TYPES.filter((x) => guard || x !== 'emergency').map((value) => ({ value, label: v(value) })) },
    ...(guard ? [{ k: 'flatId', type: 'select', options: ctx.db.flats.map((f) => ({ value: f.id, label: `${f.id} – ${f.ownerName || v('vacant')}` })) } as Field] : []),
    { k: 'date', type: 'date' },
    { k: 'time' },
    { k: 'vehicle', optional: true },
  ];
  const addButton = (guard || resident) && <Button onClick={() => setAdding(true)}><Plus className="size-4" />{t(resident ? 'visitor.preRegister' : 'visitor.newEntry')}</Button>;

  const setStatus = async (row: Row, status: string) => {
    const patch = status === 'inside' ? { status, entryAt: clock() } : status === 'exited' ? { status, exitAt: clock() } : { status };
    const ok = await run(() => api.update('visitors', row.id, patch), `done.${status}`);
    if (ok && status === 'inside') api.notify('resident', 'visitorArrived', 'visitors', row.flatId);
    return ok;
  };
  const closeVerify = () => { setVerify(null); setCode(''); setVerified(false); setWrong(false); };

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label={t('s.inside')} value={rows.filter((r) => r.status === 'inside').length} />
        <StatCard index={1} label={t('s.expectedToday')} value={rows.filter((r) => r.status === 'expected' && r.date === day()).length} />
        <StatCard index={2} label={t('s.deliveries')} value={rows.filter((r) => r.visitorType === 'delivery' && r.date === day()).length} />
        <StatCard index={3} label={t('s.visitorsToday')} value={rows.filter((r) => r.date === day()).length} />
      </div>
      {addButton && <div className="mb-3 flex justify-end">{addButton}</div>}
      <DataTable
        rows={rows}
        columns={columns(['name', 'visitorType', 'flatId', 'date', 'vehicle', 'entryAt', 'exitAt', 'status'])}
        filter={{ k: 'visitorType', options: TYPES.map((value) => ({ value, label: v(value) })) }}
        emptyAction={addButton || undefined}
        actions={(row) => (
          <>
            {guard && row.status === 'expected' && (
              <>
                {row.visitorType === 'emergency'
                  ? <Button small onClick={() => setConfirm({ row, status: 'inside' })}>{t('a.entry')}</Button>
                  : <Button small onClick={() => setVerify(row)}><ShieldCheck className="size-4" />{t('a.verify')}</Button>}
                <Button small variant="danger" onClick={() => setConfirm({ row, status: 'denied' })}>{t('a.deny')}</Button>
              </>
            )}
            {guard && row.status === 'inside' && <Button small variant="secondary" onClick={() => setConfirm({ row, status: 'exited' })}>{t('a.exit')}</Button>}
            {resident && row.status === 'expected' && <Button small variant="secondary" onClick={() => setPass(row)}>{t('visitor.pass')}</Button>}
            {resident && row.status === 'expected' && <Button small variant="danger" onClick={() => setConfirm({ row, status: 'denied' })}>{t('a.cancel')}</Button>}
          </>
        )}
      />

      {adding && (
        <Modal wide title={t(resident ? 'visitor.preRegister' : 'visitor.newEntry')} onClose={() => setAdding(false)}>
          <FormBuilder fields={fields} initial={{ date: day(), time: clock(), flatId: ctx.user.flatId }} onCancel={() => setAdding(false)} submitLabel={t('common.submit')}
            onSubmit={async (values) => {
              let row: Row | undefined;
              const ok = await run(async () => {
                if (values.date < day()) throw new Error('pastDate');
                row = await api.create('visitors', { flatId: ctx.user.flatId, ...values, status: 'expected', otp: api.newOtp() });
              }, 'done.visitor');
              if (ok) { setAdding(false); if (resident) setPass(row!); }
            }} />
        </Modal>
      )}

      {pass && (
        <Modal title={t('visitor.pass')} onClose={() => setPass(null)}>
          <motion.div id="print-area" initial={{ rotateX: -30, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} className="rounded-xl border-2 border-dashed border-primary p-5 text-center">
            <p className="font-bold">Green Valley Residency</p>
            <p className="mt-1 text-lg">{pass.name} · {pass.flatId}</p>
            <p className="text-sm text-muted">{date(pass.date)} · {pass.time}</p>
            <p className="my-3 text-4xl font-bold tracking-[0.3em] text-primary">{pass.otp}</p>
            <p className="text-sm text-muted">{t('visitor.passHint')}</p>
          </motion.div>
          <div className="no-print mt-4 flex justify-end"><Button onClick={() => window.print()}><Printer className="size-4" />{t('common.print')}</Button></div>
        </Modal>
      )}

      {verify && (
        <Modal title={`${t('visitor.verifyTitle')} – ${verify.name}`} onClose={closeVerify}>
          {verified ? (
            <>
              <SuccessTick message={t('visitor.verified')} />
              <div className="flex justify-center"><Button onClick={async () => { if (await setStatus(verify, 'inside')) closeVerify(); }}>{t('visitor.recordEntry')}</Button></div>
            </>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (code === verify.otp) setVerified(true); else setWrong(true); }}>
              <label htmlFor="otp" className="mb-1 block text-sm font-semibold">{t('visitor.enterCode')}</label>
              <motion.input id="otp" key={String(wrong)} animate={wrong ? { x: [0, -8, 8, -4, 0] } : {}} value={code} autoFocus inputMode="numeric" maxLength={6}
                onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setWrong(false); }} className="input text-center text-2xl tracking-[0.4em]" />
              {wrong && <p role="alert" className="mt-1 text-sm text-danger">{t('visitor.wrongCode')}</p>}
              <p className="mt-3 rounded-lg bg-warning/12 p-3 text-sm text-warning">{t('visitor.demoCode', { code: verify.otp })}</p>
              <div className="mt-4 flex justify-end"><Button type="submit" disabled={code.length !== 6}>{t('a.verify')}</Button></div>
            </form>
          )}
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog danger={confirm.status === 'denied'} message={t(`visitor.confirm_${confirm.status}`, { name: confirm.row.name })} onClose={() => setConfirm(null)}
          onConfirm={async () => { const c = confirm; setConfirm(null); await setStatus(c.row, c.status); }} />
      )}
    </>
  );
}
