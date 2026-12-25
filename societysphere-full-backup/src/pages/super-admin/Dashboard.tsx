import { Building2, CheckCircle2, CircleSlash, Users } from 'lucide-react';
import { Bars } from '../../components/charts/Charts';
import { Badge } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function SuperAdminDashboard() {
  const db = useDb();
  const { t, date, lang } = useLang();
  const by = (s: string) => db.societies.filter((x) => x.status === s).length;
  const growth = [-20, -14, -10, -6, -3, 0].map((offset) => {
    const d = new Date();
    d.setMonth(d.getMonth() + offset);
    return { label: new Intl.DateTimeFormat(`${lang}-IN`, { month: 'short', year: '2-digit' }).format(d), value: db.societies.filter((s) => new Date(s.registered) <= d).length };
  });
  return (
    <DashboardShell quick={['societies', 'users', 'analytics', 'activity']}
      stats={[
        { label: 's.societies', value: db.societies.length, icon: Building2 },
        { label: 's.activeSocieties', value: by('active'), icon: CheckCircle2 },
        { label: 's.inactiveSocieties', value: by('inactive'), icon: CircleSlash },
        { label: 's.users', value: db.users.length, icon: Users },
      ]}>
      <ListCard title={t('dash.approvals')} module="societies" rows={db.societies.filter((s) => s.status === 'pending')}
        render={(s) => <><span className="font-medium">{s.name}, {s.city}<span className="block text-muted">{date(s.registered)}</span></span><Badge status="pending" /></>} />
      <Bars title={t('chart.growth')} data={growth} series={[{ key: 'value', name: t('s.societies') }]} />
    </DashboardShell>
  );
}
