import { AlertTriangle, CheckCircle2, ClipboardList, MessageSquareWarning } from 'lucide-react';
import { Badge, Button } from '../../components/common/ui';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { useRun } from '../../modules/shared/Resource';
import * as api from '../../services/api';
import { useDb } from '../../services/store';
import { clock, day } from '../../utils/format';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function StaffDashboard() {
  const db = useDb();
  const user = useAuth().user!;
  const run = useRun();
  const { t, tx, date } = useLang();
  const tasks = db.tasks.filter((x) => x.assignedTo === user.name);
  const complaints = db.complaints.filter((x) => x.assignedTo === user.name && !['resolved', 'closed'].includes(x.status));
  const today = db.attendance.find((a) => a.staffName === user.name && a.date === day());
  return (
    <DashboardShell quick={['complaints', 'staff', 'notices', 'emergencies']}
      stats={[
        { label: 's.todayTasks', value: tasks.filter((x) => x.date === day()).length, icon: ClipboardList },
        { label: 's.highPriority', value: [...tasks.filter((x) => x.status !== 'completed'), ...complaints].filter((x) => x.priority === 'high').length, icon: AlertTriangle },
        { label: 's.completed', value: tasks.filter((x) => x.status === 'completed').length, icon: CheckCircle2 },
        { label: 's.myComplaints', value: complaints.length, icon: MessageSquareWarning },
      ]}>
      <section className="card flex flex-wrap items-center justify-between gap-3 p-4 lg:col-span-2">
        <p className="font-semibold">{today ? t('dash.checkedIn', { time: today.checkIn }) : t('dash.notCheckedIn')}{today?.checkOut && ` · ${t('dash.checkedOut', { time: today.checkOut })}`}</p>
        {!today && <Button onClick={() => run(() => api.create('attendance', { staffName: user.name, date: day(), checkIn: clock(), checkOut: '', status: 'present' }), 'done.checkIn')}>{t('a.checkIn')}</Button>}
        {today && !today.checkOut && <Button variant="secondary" onClick={() => run(() => api.update('attendance', today.id, { checkOut: clock() }), 'done.checkOut')}>{t('a.checkOut')}</Button>}
      </section>
      <ListCard title={t('tab.tasks')} module="staff" rows={tasks.filter((x) => x.status !== 'completed')} render={(x) => <><span className="font-medium">{tx(x.title)}<span className="block text-muted">{date(x.date)} {x.time}</span></span><Badge status={x.priority} /></>} />
      <ListCard title={t('nav.complaints')} module="complaints" rows={complaints} render={(x) => <><span className="font-medium">{tx(x.title)}<span className="block text-muted">{x.flatId}</span></span><Badge status={x.status} /></>} />
    </DashboardShell>
  );
}
