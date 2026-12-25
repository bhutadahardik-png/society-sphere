import { Bike, Car, Zap } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, StatCard } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import { ScenePanel } from '../../three-d/ScenePanel';
import { ParkingScene } from '../../three-d/lazy';
import { useColumns } from '../shared/cells';
import { useCtx, useRun } from '../shared/Resource';

export default function Parking() {
  const ctx = useCtx('parking');
  const { t, v } = useLang();
  const run = useRun();
  const { columns } = useColumns();
  const [selected, setSelected] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const resident = ctx.user.role === 'resident';
  const canManage = ctx.access === 'M';
  const slots = ctx.db.parking;
  const slot = slots.find((s) => s.id === selected);
  const own = (flatId: string) => !resident || flatId === ctx.user.flatId;
  const free = (kind?: string) => slots.filter((s) => s.status === 'available' && (!kind || s.kind === kind)).length;
  const close = () => { setSelected(null); setAssigning(false); setReleasing(false); };

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label={t('s.total')} value={slots.length} />
        <StatCard index={1} label={t('s.available')} value={free()} />
        <StatCard index={2} label={t('s.occupiedSlots')} value={slots.length - free()} />
        <StatCard index={3} label={t('s.visitorFree')} value={free('visitor')} />
      </div>

      <ScenePanel
        three={<ParkingScene slots={slots} selected={selected} onSelect={setSelected} />}
        flat={
          <div className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-5 lg:grid-cols-10">
            {slots.map((s) => {
              const Icon = s.kind === 'ev' ? Zap : s.vehicleType === 'bike' ? Bike : Car;
              return (
                <button key={s.id} type="button" onClick={() => setSelected(s.id)} aria-label={`${s.id} ${v(s.kind)} ${v(s.status)}`}
                  className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-lg border-2 text-xs font-bold ${s.status === 'occupied' ? 'border-muted bg-raised' : s.kind === 'visitor' ? 'border-dashed border-primary text-primary' : 'border-success text-success'} ${resident && s.flatId === ctx.user.flatId ? 'ring-3 ring-primary' : ''}`}>
                  <Icon className="size-5" />{s.id}<span className="font-medium">{v(s.status)}</span>
                </button>
              );
            })}
          </div>
        }
      />

      <div className="mt-4">
        <DataTable
          rows={slots.filter((s) => !resident || s.flatId === ctx.user.flatId)}
          columns={columns(['id', 'kind', 'flatId', 'vehicle', 'vehicleType', 'status'])}
          filter={{ k: 'kind', options: ['resident', 'visitor', 'ev'].map((value) => ({ value, label: v(value) })) }}
          actions={(s) => <Button small variant="secondary" onClick={() => setSelected(s.id)}>{t('common.view')}</Button>}
        />
      </div>

      {slot && !assigning && !releasing && (
        <Modal title={t('parking.slot', { id: slot.id })} onClose={close}>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">{t('f.kind')}</dt><dd>{v(slot.kind)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">{t('f.status')}</dt><dd><Badge status={slot.status} /></dd></div>
            {slot.status === 'occupied' && (own(slot.flatId) ? (
              <>
                <div className="flex justify-between"><dt className="text-muted">{t('f.flatId')}</dt><dd>{slot.flatId || '—'}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">{t('f.vehicle')}</dt><dd className="font-bold">{slot.vehicle}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">{t('f.vehicleType')}</dt><dd>{v(slot.vehicleType)}</dd></div>
              </>
            ) : <p className="text-muted">{t('parking.private')}</p>)}
          </dl>
          {canManage && (
            <div className="mt-5 flex justify-end">
              {slot.status === 'available'
                ? <Button onClick={() => setAssigning(true)}>{t('a.assign')}</Button>
                : <Button variant="danger" onClick={() => setReleasing(true)}>{t('a.release')}</Button>}
            </div>
          )}
        </Modal>
      )}
      {slot && assigning && (
        <Modal title={`${t('a.assign')} – ${slot.id}`} onClose={close}>
          <FormBuilder onCancel={close}
            fields={[
              { k: 'flatId', type: 'select', options: ctx.db.flats.filter((f) => f.status === 'occupied').map((f) => ({ value: f.id, label: f.id })) },
              { k: 'vehicle' },
              { k: 'vehicleType', type: 'select', options: ['car', 'bike'].map((value) => ({ value, label: v(value) })) },
            ]}
            onSubmit={async (values) => {
              if (await run(() => api.update('parking', slot.id, { ...values, status: 'occupied' }), 'done.assign')) close();
            }} />
        </Modal>
      )}
      {slot && releasing && (
        <ConfirmDialog danger message={t('parking.confirmRelease', { id: slot.id })} onClose={() => setReleasing(false)}
          onConfirm={async () => { const id = slot.id; close(); await run(() => api.update('parking', id, { status: 'available', flatId: '', vehicle: '', vehicleType: '' }), 'done.release'); }} />
      )}
    </>
  );
}
