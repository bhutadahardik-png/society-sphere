import { Dumbbell, PartyPopper, Trees, Waves } from 'lucide-react';
import { useState } from 'react';
import { Button, SuccessTick, Tabs } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { ScenePanel } from '../../three-d/ScenePanel';
import { FacilityScene } from '../../three-d/lazy';
import { day } from '../../utils/format';
import { useColumns } from '../shared/cells';
import { useCtx, useRun } from '../shared/Resource';

const ICONS = { clubhouse: Trees, gym: Dumbbell, pool: Waves, hall: PartyPopper };
const SLOTS = ['morning', 'afternoon', 'evening'];

export default function Facilities() {
  const ctx = useCtx('facilities');
  const { t, v, money, num } = useLang();
  const run = useRun();
  const { columns } = useColumns();
  const [active, setActive] = useState<keyof typeof ICONS>('clubhouse');
  const [booking, setBooking] = useState<'form' | 'done' | null>(null);
  const [review, setReview] = useState<{ row: Row; status: string } | null>(null);
  const resident = ctx.user.role === 'resident';
  const facility = ctx.db.facilities.find((f) => f.id === active)!;
  const Icon = ICONS[active];
  const bookings = ctx.db.bookings.filter((b) => !resident || b.flatId === ctx.user.flatId);

  return (
    <>
      <Tabs value={active} onChange={(id) => setActive(id as keyof typeof ICONS)} tabs={Object.keys(ICONS).map((id) => ({ id, label: t(`facility.${id}`) }))} />
      <div className="mb-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ScenePanel height="h-72"
          three={<FacilityScene kind={active} />}
          flat={<div className="grid h-72 place-items-center bg-gradient-to-br from-primary/20 to-success/20"><Icon className="size-24 text-primary" /></div>} />
        <div className="card flex flex-col gap-3 p-5">
          <h2 className="text-xl font-bold">{t(`facility.${active}`)}</h2>
          <p className="text-muted">{t(`facility.${active}Info`)}</p>
          <p className="text-sm">{t('facility.capacity', { n: num(facility.capacity) })}</p>
          <p className="text-sm font-semibold">{facility.charge ? t('facility.perSlot', { amount: money(facility.charge) }) : t('facility.free')}</p>
          {resident && <Button className="mt-auto" onClick={() => setBooking('form')}>{t('facility.book')}</Button>}
        </div>
      </div>

      <DataTable
        rows={bookings}
        columns={columns(['facility', 'flatId', 'date', 'slot', 'guests', 'charge', 'status'])}
        filter={{ k: 'status', options: ['pending', 'approved', 'rejected', 'cancelled'].map((value) => ({ value, label: v(value) })) }}
        actions={(row) => (
          <>
            {ctx.access === 'M' && row.status === 'pending' && (
              <>
                <Button small variant="secondary" onClick={() => setReview({ row, status: 'approved' })}>{t('a.approve')}</Button>
                <Button small variant="danger" onClick={() => setReview({ row, status: 'rejected' })}>{t('a.reject')}</Button>
              </>
            )}
            {resident && ['pending', 'approved'].includes(row.status) && <Button small variant="danger" onClick={() => setReview({ row, status: 'cancelled' })}>{t('a.cancel')}</Button>}
          </>
        )}
      />

      {booking && (
        <Modal title={`${t('facility.book')} – ${t(`facility.${active}`)}`} onClose={() => setBooking(null)}>
          {booking === 'done' ? (
            <><SuccessTick message={t('facility.requested')} /><div className="flex justify-center"><Button onClick={() => setBooking(null)}>{t('common.close')}</Button></div></>
          ) : (
            <FormBuilder onCancel={() => setBooking(null)} submitLabel={t('common.submit')} initial={{ date: day(1) }}
              fields={[
                { k: 'date', type: 'date' },
                { k: 'slot', type: 'select', options: SLOTS.map((value) => ({ value, label: v(value) })) },
                { k: 'guests', type: 'number' },
              ]}
              onSubmit={async (values) => {
                const ok = await run(async () => {
                  if (values.date < day()) throw new Error('pastDate');
                  if (values.guests < 1 || values.guests > facility.capacity) throw new Error('capacity');
                  if (api.hasBookingClash(active, values.date, values.slot)) throw new Error('slotTaken');
                  await api.create('bookings', { ...values, facility: active, flatId: ctx.user.flatId, charge: facility.charge, status: 'pending' });
                  api.notify('admin', 'newBooking', 'facilities');
                }, 'done.booking');
                if (ok) setBooking('done');
              }} />
          )}
        </Modal>
      )}
      {review && (
        <ConfirmDialog danger={review.status !== 'approved'} message={t(`facility.confirm_${review.status}`, { id: review.row.id })} onClose={() => setReview(null)}
          onConfirm={async () => {
            const r = review;
            setReview(null);
            if (await run(() => api.update('bookings', r.row.id, { status: r.status }), `done.${r.status}`) && ctx.access === 'M') {
              api.notify('resident', r.status === 'approved' ? 'requestApproved' : 'requestRejected', 'facilities', r.row.flatId);
            }
          }} />
      )}
    </>
  );
}
