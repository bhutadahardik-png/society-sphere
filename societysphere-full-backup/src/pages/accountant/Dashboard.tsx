import { Clock, ReceiptIndianRupee, ShieldCheck, Wallet } from 'lucide-react';
import { Bars } from '../../components/charts/Charts';
import { Badge } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import { billTotals } from '../../utils/bills';
import { DashboardShell, ListCard } from '../DashboardShell';

export default function AccountantDashboard() {
  const db = useDb();
  const { t, v, tx, money } = useLang();
  const totals = billTotals(db.bills);
  const spent = (c: string) => db.expenses.filter((e) => e.category === c && e.status === 'approved').reduce((a, e) => a + e.amount, 0);
  const queue = db.payments.filter((p) => p.status === 'submitted');
  return (
    <DashboardShell quick={['maintenance', 'finance', 'vendors', 'analytics']}
      stats={[
        { label: 's.collected', value: totals.paid, money: true, icon: Wallet },
        { label: 's.pendingDues', value: totals.due, money: true, icon: Clock },
        { label: 's.approvedSpend', value: db.expenses.filter((e) => e.status === 'approved').reduce((a, e) => a + e.amount, 0), money: true, icon: ReceiptIndianRupee },
        { label: 's.toVerify', value: queue.length, icon: ShieldCheck },
      ]}>
      <Bars money title={t('chart.budget')} data={db.budgets.map((b) => ({ label: v(b.category), allocated: b.allocated, spent: spent(b.category) }))} series={[{ key: 'allocated', name: t('s.allocated') }, { key: 'spent', name: t('s.spent') }]} />
      <ListCard title={t('dash.verifyQueue')} module="maintenance" rows={queue} render={(p) => <><span className="font-medium">{p.flatId} · {money(p.amount)}<span className="block text-muted">{p.reference}</span></span><Badge status={p.status} /></>} />
      <ListCard title={t('tab.invoices')} module="finance" rows={db.invoices} render={(i) => <><span className="font-medium">{tx(i.vendor)}<span className="block text-muted">{money(i.amount)}</span></span><Badge status={i.status} /></>} />
    </DashboardShell>
  );
}
