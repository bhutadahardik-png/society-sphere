import { DoorOpen, MessageSquareWarning, ReceiptIndianRupee, Vote } from 'lucide-react';
import { Badge } from '../../components/common/ui';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import { billTotals } from '../../utils/bills';
import type { Row } from '../../types';
import { day } from '../../utils/format';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function ResidentDashboard() {
  const db = useDb();
  const user = useAuth().user!;
  const { t, tx, date } = useLang();
  const mine = (list: Row[]) => list.filter((r) => r.flatId === user.flatId);
  const complaints = mine(db.complaints);
  const visitors = mine(db.visitors).filter((v) => v.status === 'expected' && v.date >= day());
  return (
    <DashboardShell quick={['maintenance', 'complaints', 'visitors', 'facilities']}
      stats={[
        { label: 's.amountDue', value: billTotals(mine(db.bills)).due, money: true, icon: ReceiptIndianRupee },
        { label: 's.myComplaints', value: complaints.filter((c) => !['resolved', 'closed'].includes(c.status)).length, icon: MessageSquareWarning },
        { label: 's.expectedVisitors', value: visitors.length, icon: DoorOpen },
        { label: 's.openPolls', value: db.polls.filter((p) => p.status === 'open' && p.closes >= day() && !p.voted.includes(user.flatId ?? user.id)).length, icon: Vote },
      ]}>
      <ListCard title={t('nav.notices')} module="notices" rows={db.notices} render={(n) => <><span className="font-medium">{tx(n.title)}<span className="block text-muted">{tx(n.body)}</span></span></>} />
      <ListCard title={t('nav.complaints')} module="complaints" rows={complaints} render={(c) => <><span className="font-medium">{tx(c.title)}</span><Badge status={c.status} /></>} />
      <ListCard title={t('nav.visitors')} module="visitors" rows={visitors} render={(v) => <><span className="font-medium">{v.name}</span><span className="text-muted">{date(v.date)} {v.time}</span></>} />
      <ListCard title={t('nav.emergencies')} module="emergencies" rows={db.contacts} render={(c) => <><span className="font-medium">{tx(c.name)}</span><a href={`tel:${c.phone}`} className="font-bold text-primary">{c.phone}</a></>} />
    </DashboardShell>
  );
}
