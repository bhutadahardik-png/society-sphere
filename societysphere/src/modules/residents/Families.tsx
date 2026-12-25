/** Read-only family list for every role: all families together, or one wing at a time. */
import { useMemo, useState } from 'react';
import { Tabs } from '../../components/common/ui';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import type { Row } from '../../types';
import { buildResources } from '../shared/resources';
import { ResourceTabs, useCtx } from '../shared/Resource';
import { useColumns } from '../shared/cells';

export default function Families() {
  const ctx = useCtx('residents');
  const { t } = useLang();
  const { columns } = useColumns();
  const [tab, setTab] = useState(() => (ctx.user.role === 'secretary' && ctx.db.users.some((u) => u.status === 'pending') ? 'requests' : 'allFamilies'));
  const [chosen, setChosen] = useState(ctx.user.flatId?.split('-')[0] ?? '');

  // One row per person: each flat's owner first, then the family members of that flat.
  const people = useMemo(() => {
    const owners: Row[] = ctx.db.flats
      .filter((f) => f.status === 'occupied' && f.ownerName)
      .map((f) => ({
        id: f.id, flatId: f.id, name: f.ownerName, relation: 'owner',
        phone: ctx.db.residents.find((r) => r.flatId === f.id && r.name === f.ownerName)?.phone ?? f.ownerPhone,
      }));
    // The sort is stable, so the owner stays above the family members.
    return [...owners, ...ctx.db.family].sort((a, b) => String(a.flatId).localeCompare(String(b.flatId), 'en', { numeric: true }));
  }, [ctx.db]);

  // Flat numbers start with the wing letter, e.g. A-101.
  const wingOf = (p: Row) => String(p.flatId).split('-')[0];
  const wings = [...new Set(people.map(wingOf))];
  const wing = wings.includes(chosen) ? chosen : wings[0] ?? '';
  const secretary = ctx.user.role === 'secretary';
  const ids = ['allFamilies', 'wingwise', ...(secretary ? ['requests', 'accounts'] : [])];

  return (
    <>
      <Tabs value={tab} onChange={setTab} tabs={ids.map((id) => ({ id, label: t(`tab.${id}`) }))} />
      {tab === 'requests' || tab === 'accounts' ? (
        <ResourceTabs key={tab} module="residents" resources={buildResources(t, ctx).residents.filter((r) => r.id === tab)} />
      ) : tab === 'wingwise' ? (
        <>
          <label className="mb-3 flex items-center gap-3 text-sm font-semibold">
            {t('f.wing')}
            <select value={wing} onChange={(e) => setChosen(e.target.value)} className="input !w-auto">
              {wings.map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
          </label>
          <DataTable key={wing} rows={people.filter((p) => wingOf(p) === wing)} columns={columns(['flatId', 'name', 'relation', 'phone'])} pageSize={200} />
        </>
      ) : (
        <DataTable key="all" rows={people} columns={columns(['flatId', 'name', 'relation', 'phone'])} pageSize={200} />
      )}
    </>
  );
}
