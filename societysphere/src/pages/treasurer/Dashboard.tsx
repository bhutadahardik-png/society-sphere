import { Clock, ReceiptIndianRupee, ShieldCheck, Wallet } from 'lucide-react';
import { Bars } from '../../components/charts/Charts';
import { Badge } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import { billTotals } from '../../utils/bills';
import { month } from '../../utils/format';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function TreasurerDashboard() {
  const db = useDb();
  const { t, tx, money, lang } = useLang();
  const totals = billTotals(db.bills);
  const queue = db.payments.filter((p) => p.status === 'submitted');
  const data = [-2, -1, 0].map((o) => {
    const x = billTotals(db.bills.filter((b) => b.month === month(o)));
    return { label: new Intl.DateTimeFormat(`${lang}-IN`, { month: 'short' }).format(new Date(`${month(o)}-01`)), paid: x.paid, due: x.due };
  });
  return (
    <DashboardShell quick={['maintenance', 'finance', 'residents', 'notices']}
      stats={[
        { label: 's.collected', value: totals.paid, money: true, icon: Wallet },
        { label: 's.pendingDues', value: totals.due, money: true, icon: Clock },
        { label: 's.approvedSpend', value: db.expenses.filter((e) => e.status === 'approved').reduce((a, e) => a + e.amount, 0), money: true, icon: ReceiptIndianRupee },
        { label: 's.toVerify', value: queue.length, icon: ShieldCheck },
      ]}>
      <Bars money title={t('chart.collection')} data={data} series={[{ key: 'paid', name: t('s.collected') }, { key: 'due', name: t('s.pendingDues') }]} />
      <ListCard title={t('dash.verifyQueue')} module="maintenance" rows={queue} render={(p) => <><span className="font-medium">{p.flatId} · {money(p.amount)}<span className="block text-muted">{p.reference}</span></span><Badge status={p.status} /></>} />
      <ListCard title={t('tab.expenses')} module="finance" rows={db.expenses.filter((e) => e.status === 'pending')} render={(e) => <><span className="font-medium">{tx(e.title)}<span className="block text-muted">{money(e.amount)}</span></span><Badge status={e.status} /></>} />
    </DashboardShell>
  );
}
