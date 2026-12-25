import { Send } from 'lucide-react';
import { useState } from 'react';
import { Button, StatCard } from '../../components/common/ui';
import { FormBuilder, type Field } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { clock, day } from '../../utils/format';
import { useColumns } from '../shared/cells';
import { useCtx, useRun } from '../shared/Resource';

const PURPOSES = ['guest', 'delivery', 'cab', 'service', 'other'];

/** The gate entry form, shared with the watchman's home screen. */
export function NewVisitor({ onClose }: { onClose: () => void }) {
  const { db } = useCtx('visitors');
  const { t, v } = useLang();
  const run = useRun();
  const fields: Field[] = [
    { k: 'name' },
    { k: 'phone', type: 'tel' },
    { k: 'flatId', type: 'select', options: db.flats.filter((f) => f.status === 'occupied').map((f) => ({ value: f.id, label: `${f.id} – ${f.ownerName}` })) },
    { k: 'purpose', type: 'select', options: PURPOSES.map((value) => ({ value, label: v(value) })) },
    { k: 'vehicle', optional: true },
    { k: 'photo', type: 'photo', optional: true },
  ];
  return (
    <Modal wide title={t('visitor.newEntry')} onClose={onClose}>
      <FormBuilder fields={fields} onCancel={onClose} submitLabel={t('visitor.send')}
        onSubmit={async (values) => { if (await run(() => api.sendVisitor(values), 'done.sent')) onClose(); }} />
    </Modal>
  );
}

export default function Visitors() {
  const ctx = useCtx('visitors');
  const { t, v } = useLang();
  const run = useRun();
  const { columns } = useColumns();
  const [adding, setAdding] = useState(false);
  const [phoneOk, setPhoneOk] = useState<Row | null>(null);
  const watchman = ctx.user.role === 'watchman';
  const resident = ctx.user.role === 'resident';

  const rows = ctx.db.visitors.filter((r) => !resident || r.flatId === ctx.user.flatId);
  const count = (status: string) => rows.filter((r) => r.status === status).length;
  const addButton = watchman && <Button onClick={() => setAdding(true)}><Send className="size-4" />{t('visitor.newEntry')}</Button>;
  const mark = (row: Row, patch: Record<string, unknown>, message: string) => run(() => api.update('visitors', row.id, patch), message);

  return (
    <>
      {!watchman && <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label={t('s.waiting')} value={count('waiting')} />
        <StatCard index={1} label={t('s.allowed')} value={count('approved')} />
        <StatCard index={2} label={t('s.inside')} value={count('inside')} />
        <StatCard index={3} label={t('s.visitorsToday')} value={rows.filter((r) => r.date === day()).length} />
      </div>}
      {addButton && <div className="mb-3 flex justify-end">{addButton}</div>}
      <DataTable
        rows={rows}
        columns={columns(['name', 'phone', 'flatId', 'purpose', 'date', 'entryAt', 'exitAt', 'status'])}
        filter={{ k: 'status', options: ['waiting', 'approved', 'rejected', 'inside', 'exited'].map((value) => ({ value, label: v(value) })) }}
        emptyAction={addButton || undefined}
        actions={(row) => (
          <>
            {resident && row.status === 'waiting' && (
              <>
                <Button small onClick={() => run(() => api.answerVisitor(row, true), 'done.allowed')}>{t('a.allow')}</Button>
                <Button small variant="danger" onClick={() => run(() => api.answerVisitor(row, false), 'done.denied')}>{t('a.deny')}</Button>
              </>
            )}
            {watchman && row.status === 'waiting' && <Button small variant="secondary" onClick={() => setPhoneOk(row)}>{t('a.phoneOk')}</Button>}
            {watchman && row.status === 'approved' && <Button small onClick={() => mark(row, { status: 'inside', entryAt: clock() }, 'done.entry')}>{t('a.entry')}</Button>}
            {watchman && row.status === 'inside' && <Button small variant="secondary" onClick={() => mark(row, { status: 'exited', exitAt: clock() }, 'done.exit')}>{t('a.exit')}</Button>}
          </>
        )}
      />

      {adding && <NewVisitor onClose={() => setAdding(false)} />}
      {phoneOk && (
        <ConfirmDialog message={t('visitor.confirmPhone', { name: phoneOk.name, flat: phoneOk.flatId })} onClose={() => setPhoneOk(null)}
          onConfirm={async () => { const row = phoneOk; setPhoneOk(null); await run(() => api.answerVisitor(row, true), 'done.allowed'); }} />
      )}
    </>
  );
}
