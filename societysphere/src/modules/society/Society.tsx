import { canSeeComplaint } from '../../utils/reminders';
import { useState } from 'react';
import { Badge, Button, StatCard } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { Modal } from '../../components/modals/Modal';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { ScenePanel } from '../../three-d/ScenePanel';
import { BuildingScene } from '../../three-d/lazy';
import { flatState } from '../../utils/flats';
import { useCtx, useRun } from '../shared/Resource';

const COLOR: Record<string, string> = { occupied: '#16a34a', vacant: '#9ca3af', duesPending: '#f97316', attention: '#dc2626' };
const SYMBOL: Record<string, string> = { occupied: '●', vacant: '○', duesPending: '₹', attention: '!' };

export default function Society() {
  const ctx = useCtx('society');
  const { t, v, num, money } = useLang();
  const run = useRun();
  const resident = ctx.user.role === 'resident';
  const own = ctx.db.flats.find((f) => f.id === ctx.user.flatId);
  const [wing, setWing] = useState(own?.wing ?? 'A');
  const [floor, setFloor] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const flats = ctx.db.flats.filter((f) => f.wing === wing);
  const states = new Map(flats.map((f) => [f.id, flatState(f, ctx.db.bills)]));
  const flat = ctx.db.flats.find((f) => f.id === selected);
  // Residents see the building layout but only their own flat's details.
  const canOpen = (id: string) => !resident || id === ctx.user.flatId;
  const select = (id: string) => canOpen(id) && setSelected(id);
  const floors = [...new Set(flats.map((f) => f.floor as number))].sort((a, b) => b - a);
  const shownFloors = floor ? [floor] : floors;
  const colorOf = (f: Row) => (resident && f.id !== ctx.user.flatId ? (f.status === 'vacant' ? COLOR.vacant : COLOR.occupied) : COLOR[states.get(f.id)!]);
  const stateCount = (s: string) => flats.filter((f) => states.get(f.id) === s).length;
  const residents = ctx.db.residents.filter((r) => r.flatId === selected);
  const due = ctx.db.bills.filter((b) => b.flatId === selected && b.status !== 'paid').reduce((a, b) => a + b.amount, 0);

  return (
    <>
      {!resident ? (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Object.keys(COLOR).map((s, i) => <StatCard key={s} index={i} label={t(`flat.${s}`)} value={stateCount(s)} />)}
        </div>
      ) : own && (
        <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="font-semibold">{t('flat.yours', { id: own.id })} · {v(own.flatType)} · {num(own.area)} {t('flat.sqft')}</p>
          <Button onClick={() => setSelected(own.id)}>{t('common.view')}</Button>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {['A', 'B', 'C'].map((w) => <Button key={w} small variant={w === wing ? 'primary' : 'secondary'} aria-pressed={w === wing} onClick={() => setWing(w)}>{t('flat.wing', { wing: w })}</Button>)}
        <select aria-label={t('f.floor')} value={floor} onChange={(e) => setFloor(Number(e.target.value))} className="input !w-auto">
          <option value={0}>{t('flat.allFloors')}</option>
          {[...floors].reverse().map((n) => <option key={n} value={n}>{t('flat.floorN', { n })}</option>)}
        </select>
        <ul className="ml-auto flex flex-wrap gap-3 text-sm">
          {Object.entries(COLOR).map(([s, c]) => (
            <li key={s} className="flex items-center gap-1.5"><span className="grid size-4 place-items-center rounded text-[10px] font-bold text-white" style={{ background: c }}>{SYMBOL[s]}</span>{t(`flat.${s}`)}</li>
          ))}
        </ul>
      </div>

      <ScenePanel
        three={<BuildingScene flats={flats} colorOf={colorOf} floor={floor} selected={selected} onSelect={select} />}
        flat={
          <div className="space-y-2 overflow-x-auto p-4">
            {shownFloors.map((n) => (
              <div key={n} className="flex min-w-[320px] items-center gap-2">
                <span className="w-16 shrink-0 text-sm text-muted">{t('flat.floorN', { n })}</span>
                {flats.filter((f) => f.floor === n).map((f) => (
                  <button key={f.id} type="button" disabled={!canOpen(f.id)} onClick={() => select(f.id)}
                    aria-label={`${f.id} ${canOpen(f.id) ? t(`flat.${states.get(f.id)}`) : ''}`}
                    className="min-h-11 flex-1 rounded-lg text-sm font-semibold text-white transition enabled:hover:brightness-110 disabled:opacity-50" style={{ background: colorOf(f) }}>
                    {canOpen(f.id) && <span className="mr-1">{SYMBOL[states.get(f.id)!]}</span>}{f.id}
                  </button>
                ))}
              </div>
            ))}
          </div>
        }
      />

      {flat && (
        <Modal title={t('flat.title', { id: flat.id })} onClose={() => { setSelected(null); setEditing(false); }}>
          {editing ? (
            <FormBuilder initial={{ ...flat, attention: flat.attention ? 'yes' : 'no' }} onCancel={() => setEditing(false)}
              fields={[
                { k: 'status', type: 'select', options: ['occupied', 'vacant'].map((value) => ({ value, label: v(value) })) },
                { k: 'ownerName', optional: true },
                { k: 'ownerPhone', type: 'tel', optional: true },
                { k: 'area', type: 'number' },
                { k: 'flatType', type: 'select', options: ['1BHK', '2BHK', '3BHK'].map((value) => ({ value, label: value })) },
                { k: 'attention', type: 'select', options: ['yes', 'no'].map((value) => ({ value, label: v(value) })) },
              ]}
              onSubmit={async (values) => {
                const patch = 'attention' in values ? { ...values, attention: values.attention === 'yes' } : values;
                if (await run(() => api.update('flats', flat.id, patch))) setEditing(false);
              }}
              key={flat.id} />
          ) : (
            <>
              <dl className="space-y-2 text-sm">
                {[
                  [t('f.status'), <Badge key="s" status={flat.status} />],
                  [t('f.ownerName'), flat.ownerName || '—'],
                  [t('f.flatType'), flat.flatType],
                  [t('f.area'), `${num(flat.area)} ${t('flat.sqft')}`],
                  [t('s.pendingDues'), money(due)],
                  [t('nav.residents'), residents.map((r) => r.name).join(', ') || '—'],
                  [t('nav.complaints'), num(ctx.db.complaints.filter((c) => canSeeComplaint(c, ctx.user) && c.flatId === flat.id && !['resolved', 'closed'].includes(c.status)).length)],
                ].map(([k, value], i) => <div key={i} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{value}</dd></div>)}
              </dl>
              {ctx.access === 'M' && <div className="mt-5 flex justify-end"><Button onClick={() => setEditing(true)}>{t('common.edit')}</Button></div>}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
