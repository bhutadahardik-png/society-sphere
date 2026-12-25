import { Building, Clock, DoorOpen, HandCoins, IndianRupee, MessageSquareWarning, ReceiptIndianRupee, UserPlus, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { byMonth, trackDues, wingOf } from '../../utils/bills';
import { day } from '../../utils/format';
import { useDb } from '../../services/store';
import { canSeeComplaint } from '../../utils/reminders';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function SecretaryDashboard() {
  const db = useDb();
  const { t, tx, v, money, date } = useLang();
  const bookings = db.bookings.filter((b) => b.status === 'pending' && b.date >= day());
  const requests = db.users.filter((u) => u.status === 'pending');
  const expenses = db.expenses.filter((e) => e.status === 'pending');
  const complaints = db.complaints.filter((c) => canSeeComplaint(c, { role: 'secretary' }));
  const documents = db.documents.filter((d) => d.status === 'pending');
  const openComplaints = complaints.filter((c) => !['resolved', 'closed'].includes(c.status));
  const money_ = byMonth(db.bills, db.payments, day()).reduce(
    (a, r) => ({ collected: a.collected + r.collected, pending: a.pending + r.pending, waiting: a.waiting + r.waiting }),
    { collected: 0, pending: 0, waiting: 0 },
  );
  const flats = trackDues(db.bills, db.payments, day());
  const wings = [...new Set(flats.map((f) => wingOf(f.flatId)))].sort();
  const cell = 'px-2 py-2 text-right whitespace-nowrap';
  return (
    <DashboardShell quick={['maintenance', 'complaints', 'finance', 'residents']}
      stats={[
        { label: 's.occupiedFlats', value: db.flats.filter((f) => f.status === 'occupied').length, icon: Building },
        { label: 's.openComplaints', value: openComplaints.length, icon: MessageSquareWarning },
        { label: 's.requests', value: requests.length, icon: UserPlus },
        { label: 's.expensesToApprove', value: expenses.length, icon: Wallet },
        { label: 's.collected', value: money_.collected, money: true, icon: HandCoins },
        { label: 's.pendingDues', value: money_.pending, money: true, icon: IndianRupee },
        { label: 's.approvedSpend', value: db.expenses.filter((e) => e.status === 'approved').reduce((a, e) => a + e.amount, 0), money: true, icon: ReceiptIndianRupee },
        { label: 's.inside', value: db.visitors.filter((x) => x.status === 'inside').length, icon: DoorOpen },
      ]}>
      <section className="card p-4 lg:col-span-2">
        <h2 className="mb-2 font-bold">{t('bill.wingWise')}</h2>
        {money_.waiting > 0 && <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-warning"><Clock className="size-4" />{t('bill.waitingShort')}: {money(money_.waiting)}</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="border-b border-line text-muted">
              <tr><th className="px-2 py-2 text-left">{t('bill.wingHead')}</th><th className={cell}>{t('bill.allPaid')}</th><th className={cell}>{t('bill.notPaid')}</th><th className={cell}>{t('s.pendingDues')}</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {wings.map((w) => {
                const mine = flats.filter((f) => wingOf(f.flatId) === w);
                const owing = mine.filter((f) => f.due + f.penalty > 0);
                return (
                  <tr key={w}>
                    <th className="px-2 py-2 text-left font-medium">{t('bill.wing', { wing: w })}</th>
                    <td className={`${cell} text-success`}>{mine.filter((f) => f.status === 'on_time').length}</td>
                    <td className={`${cell} text-danger`}>{owing.length}</td>
                    <td className={cell}>{money(owing.reduce((a, f) => a + f.due + f.penalty, 0))}</td>
                    <td className={cell}><Link to={`/secretary/maintenance?wing=${w}`} className="font-semibold text-primary hover:underline">{t('common.view')}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <ListCard title={t('tab.requests')} module="residents" rows={requests} render={(u) => <><span className="font-medium">{u.name}<span className="block text-muted">{u.flatId}</span></span><Badge status="pending" /></>} />
      <ListCard title={t('nav.bookings')} module="bookings" rows={bookings} render={(b) => <><span className="font-medium">{v(b.facility)} · {b.flatId}<span className="block text-muted">{date(b.date)} · {v(b.slot)}</span></span><Badge status={b.status} /></>} />
      <ListCard title={t('nav.documents')} module="documents" rows={documents} render={(d) => <><span className="font-medium">{tx(d.title)}<span className="block text-muted">{v(d.writtenBy)}</span></span><Badge status={d.status} /></>} />
      <ListCard title={t('tab.expenses')} module="finance" rows={expenses} render={(e) => <><span className="font-medium">{tx(e.title)}<span className="block text-muted">{money(e.amount)}</span></span><Badge status={e.status} /></>} />
      <ListCard title={t('nav.complaints')} module="complaints" rows={openComplaints} render={(c) => <><span className="font-medium">{tx(c.title)}<span className="block text-muted">{c.flatId}</span></span><Badge status={c.status} /></>} />
      <ListCard title={t('nav.notices')} module="notices" rows={db.notices} render={(n) => <span className="font-medium">{tx(n.title)}<span className="block text-muted">{date(n.date)}</span></span>} />
    </DashboardShell>
  );
}
