import { Download, Printer } from 'lucide-react';
import { useState } from 'react';
import { Bars, Donut } from '../../components/charts/Charts';
import { Button, StatCard } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { downloadCsv, month } from '../../utils/format';
import { useCtx } from '../shared/Resource';

export default function Analytics() {
  const { db, user } = useCtx('analytics');
  const { t, v, money, date, lang } = useLang();
  const [period, setPeriod] = useState<'monthly' | 'annual'>('monthly');
  const months = [-5, -4, -3, -2, -1, 0].map(month);
  const shortMonth = (m: string) => new Intl.DateTimeFormat(`${lang}-IN`, { month: 'short' }).format(new Date(`${m}-01`));
  const sum = (list: { [k: string]: any }[], k = 'amount') => list.reduce((a, r) => a + r[k], 0);
  const finance = months.map((m) => ({
    m,
    label: shortMonth(m),
    income: sum(db.bills.filter((b) => b.month === m && b.status === 'paid')),
    expense: sum(db.expenses.filter((e) => e.date.startsWith(m) && e.status === 'approved')),
  }));
  const rows = period === 'monthly' ? finance.slice(-1) : finance;
  const group = (list: { [k: string]: any }[], key: string, value?: string) =>
    Object.entries(list.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r[key]]: (acc[r[key]] ?? 0) + (value ? r[value] : 1) }), {}))
      .map(([k, n]) => ({ label: v(k), value: n }));

  if (user.role === 'superAdmin') {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title={t('chart.flatsPerSociety')} data={db.societies.map((s) => ({ label: s.name.split(' ')[0], value: s.flats }))} series={[{ key: 'value', name: t('f.flats') }]} />
        <Donut title={t('chart.societyStatus')} data={group(db.societies, 'status')} />
        <Donut title={t('chart.usersByRole')} data={group(db.users, 'role')} />
      </div>
    );
  }

  const totalIncome = sum(rows, 'income');
  const totalExpense = sum(rows, 'expense');
  const exportCsv = () => downloadCsv(`societysphere-${period}-report`, [
    [t('report.demo')],
    [t('f.month'), t('chart.income'), t('chart.expense'), t('chart.balance')],
    ...rows.map((r) => [date(r.m), r.income, r.expense, r.income - r.expense]),
  ]);

  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        {(['monthly', 'annual'] as const).map((p) => <Button key={p} small variant={p === period ? 'primary' : 'secondary'} aria-pressed={p === period} onClick={() => setPeriod(p)}>{t(`report.${p}`)}</Button>)}
        <span className="grow" />
        <Button small variant="secondary" onClick={exportCsv}><Download className="size-4" />CSV</Button>
        <Button small variant="secondary" onClick={() => window.print()}><Printer className="size-4" />{t('report.pdf')}</Button>
      </div>
      <div id="print-area">
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <StatCard money label={t('chart.income')} value={totalIncome} />
          <StatCard money label={t('chart.expense')} value={totalExpense} />
          <StatCard money label={t('chart.balance')} value={totalIncome - totalExpense} />
        </div>
        <div className="card mb-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="p-3 text-left font-bold">{t(`report.${period}`)} – {t('report.demo')}</caption>
            <thead className="bg-raised"><tr>{[t('f.month'), t('chart.income'), t('chart.expense'), t('chart.balance')].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.m} className="border-t border-line"><td className="px-3 py-2">{date(r.m)}</td><td className="px-3 py-2">{money(r.income)}</td><td className="px-3 py-2">{money(r.expense)}</td><td className="px-3 py-2 font-semibold">{money(r.income - r.expense)}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Bars money title={t('chart.incomeExpense')} data={finance} series={[{ key: 'income', name: t('chart.income') }, { key: 'expense', name: t('chart.expense') }]} />
          <Donut money title={t('chart.expenseByCategory')} data={group(db.expenses.filter((e) => e.status === 'approved'), 'category', 'amount')} />
          <Donut title={t('chart.complaintsByStatus')} data={group(db.complaints, 'status')} />
          <Donut title={t('chart.occupancy')} data={group(db.flats, 'status')} />
        </div>
      </div>
    </>
  );
}
