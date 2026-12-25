import { DoorOpen, Megaphone, MessageSquareWarning, ReceiptIndianRupee } from 'lucide-react';
import { Badge } from '../../components/common/ui';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import type { Row } from '../../types';
import { billTotals } from '../../utils/bills';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function ResidentDashboard() {
  const db = useDb();
  const user = useAuth().user!;
  const { t, tx, v, date } = useLang();
  const mine = (list: Row[]) => list.filter((r) => r.flatId === user.flatId);
  const complaints = mine(db.complaints).filter((c) => c.status !== 'closed');
  const visitors = mine(db.visitors);
  return (
    <DashboardShell quick={['visitors', 'maintenance', 'complaints', 'notices']}
      stats={[
        { label: 's.atGate', value: visitors.filter((x) => x.status === 'waiting').length, icon: DoorOpen },
        { label: 's.amountDue', value: billTotals(mine(db.bills)).due, money: true, icon: ReceiptIndianRupee },
        { label: 's.myComplaints', value: complaints.filter((c) => !['resolved', 'closed'].includes(c.status)).length, icon: MessageSquareWarning },
        { label: 's.notices', value: db.notices.length, icon: Megaphone },
      ]}>
      <ListCard title={t('nav.visitors')} module="visitors" rows={visitors} render={(x) => <><span className="font-medium">{x.name}<span className="block text-muted">{v(x.purpose)} · {date(x.date)} {x.time}</span></span><Badge status={x.status} /></>} />
      <ListCard title={t('nav.notices')} module="notices" rows={db.notices} render={(n) => <span className="font-medium">{tx(n.title)}<span className="block text-muted">{date(n.date)}</span><span className="block text-muted">{tx(n.body)}</span></span>} />
      <ListCard title={t('nav.complaints')} module="complaints" rows={complaints} render={(c) => <><span className="font-medium">{tx(c.title)}</span><Badge status={c.status} /></>} />
    </DashboardShell>
  );
}
