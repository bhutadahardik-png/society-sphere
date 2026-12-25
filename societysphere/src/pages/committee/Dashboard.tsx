import { Building, CheckCircle2, MessageSquareWarning, Megaphone } from 'lucide-react';
import { Badge } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import { canSeeComplaint } from '../../utils/reminders';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function CommitteeDashboard() {
  const db = useDb();
  const { t, tx, date } = useLang();
  const complaints = db.complaints.filter((c) => canSeeComplaint(c, { role: 'committee' }));
  const open = complaints.filter((c) => !['resolved', 'closed'].includes(c.status));
  return (
    <DashboardShell quick={['complaints', 'notices', 'visitors', 'finance']}
      stats={[
        { label: 's.openComplaints', value: open.length, icon: MessageSquareWarning },
        { label: 's.resolved', value: complaints.length - open.length, icon: CheckCircle2 },
        { label: 's.occupiedFlats', value: db.flats.filter((f) => f.status === 'occupied').length, icon: Building },
        { label: 's.notices', value: db.notices.length, icon: Megaphone },
      ]}>
      <ListCard title={t('nav.complaints')} module="complaints" rows={open} render={(c) => <><span className="font-medium">{tx(c.title)}<span className="block text-muted">{c.flatId}</span></span><Badge status={c.status} /></>} />
      <ListCard title={t('nav.notices')} module="notices" rows={db.notices} render={(n) => <span className="font-medium">{tx(n.title)}<span className="block text-muted">{date(n.date)}</span></span>} />
    </DashboardShell>
  );
}
