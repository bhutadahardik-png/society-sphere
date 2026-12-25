import { Building, DoorOpen, MessageSquareWarning, Wallet } from 'lucide-react';
import { Bars } from '../../components/charts/Charts';
import { Badge } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import { day, month } from '../../utils/format';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function AdminDashboard() {
  const db = useDb();
  const { t, tx, lang } = useLang();
  const collection = [-2, -1, 0].map((o) => {
    const list = db.bills.filter((b) => b.month === month(o));
    const sum = (paid: boolean) => list.filter((b) => (b.status === 'paid') === paid).reduce((a, b) => a + b.amount, 0);
    return { label: new Intl.DateTimeFormat(`${lang}-IN`, { month: 'short' }).format(new Date(`${month(o)}-01`)), paid: sum(true), due: sum(false) };
  });
  const approvals = [
    ...db.users.filter((u) => u.status === 'pending').map((u) => ({ id: u.id, name: u.name, module: 'residents' })),
    ...db.bookings.filter((b) => b.status === 'pending').map((b) => ({ id: b.id, name: t(`facility.${b.facility}`), module: 'facilities' })),
    ...db.moves.filter((m) => m.status === 'pending').map((m) => ({ id: m.id, name: m.name, module: 'move' })),
  ];
  return (
    <DashboardShell quick={['society', 'residents', 'maintenance', 'notices']}
      stats={[
        { label: 's.occupiedFlats', value: db.flats.filter((f) => f.status === 'occupied').length, icon: Building },
        { label: 's.collectionMonth', value: collection[2].paid, money: true, icon: Wallet },
        { label: 's.openComplaints', value: db.complaints.filter((c) => !['resolved', 'closed'].includes(c.status)).length, icon: MessageSquareWarning },
        { label: 's.visitorsToday', value: db.visitors.filter((v) => v.date === day()).length, icon: DoorOpen },
      ]}>
      <Bars money title={t('chart.collection')} data={collection} series={[{ key: 'paid', name: t('s.collected') }, { key: 'due', name: t('s.pendingDues') }]} />
      <ListCard title={t('dash.approvals')} module={approvals[0]?.module ?? 'residents'} rows={approvals}
        render={(r) => <><span className="font-medium">{r.name}<span className="block text-muted">{t(`nav.${r.module}`)}</span></span><Badge status="pending" /></>} />
      <ListCard title={t('nav.complaints')} module="complaints" rows={db.complaints}
        render={(c) => <><span className="font-medium">{tx(c.title)}<span className="block text-muted">{c.flatId}</span></span><Badge status={c.status} /></>} />
      <ListCard title={t('nav.notices')} module="notices" rows={db.notices} render={(n) => <span className="font-medium">{tx(n.title)}</span>} />
    </DashboardShell>
  );
}
