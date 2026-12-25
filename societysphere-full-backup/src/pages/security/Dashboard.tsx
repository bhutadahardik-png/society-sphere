import { DoorOpen, LogIn, Package, Plus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import { day } from '../../utils/format';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function SecurityDashboard() {
  const db = useDb();
  const { t, v } = useLang();
  const today = db.visitors.filter((x) => x.date === day());
  const row = (x: (typeof today)[number]) => <><span className="font-medium">{x.name}<span className="block text-muted">{x.flatId} · {v(x.visitorType)} {x.vehicle && `· ${x.vehicle}`}</span></span><Badge status={x.status} /></>;
  return (
    <DashboardShell quick={['visitors', 'domestic-help', 'parking', 'emergencies']}
      stats={[
        { label: 's.inside', value: db.visitors.filter((x) => x.status === 'inside').length, icon: LogIn },
        { label: 's.expectedToday', value: today.filter((x) => x.status === 'expected').length, icon: DoorOpen },
        { label: 's.deliveries', value: today.filter((x) => x.visitorType === 'delivery').length, icon: Package },
        { label: 's.visitorsToday', value: today.length, icon: Users },
      ]}>
      <Link to="/security/visitors" className="flex min-h-16 items-center justify-center gap-2 rounded-xl bg-primary text-lg font-bold text-on-primary hover:opacity-90 lg:col-span-2"><Plus className="size-6" />{t('visitor.newEntry')}</Link>
      <ListCard title={t('s.expectedToday')} module="visitors" rows={today.filter((x) => x.status === 'expected')} render={row} />
      <ListCard title={t('s.inside')} module="visitors" rows={db.visitors.filter((x) => x.status === 'inside')} render={row} />
    </DashboardShell>
  );
}
