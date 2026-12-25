import { Bar, BarChart, CartesianGrid, Label, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_COLORS } from '../../components/charts/Charts';
import { useLang } from '../../hooks/useLang';
import type { Row } from '../../types';

const axis = { fill: 'var(--muted)', fontSize: 12 };

/** Approved expenses added up month by month. A new approval raises that month's bar. */
export function ExpenseChart({ rows }: { rows: Row[] }) {
  const { t, money, date, lang } = useLang();
  const approved = rows.filter((r) => r.status === 'approved');
  const data = [...new Set(approved.map((r) => String(r.date).slice(0, 7)))].sort().map((month) => ({
    label: date(month),
    amount: approved.filter((r) => String(r.date).startsWith(month)).reduce((a, r) => a + Number(r.amount), 0),
  }));
  const short = (n: number) => new Intl.NumberFormat(`${lang}-IN`, { notation: 'compact' }).format(n);

  return (
    <section className="card mb-4 p-4">
      <h2 className="mb-3 font-bold">{t('finance.monthly')}</h2>
      <div className="h-72" role="img" aria-label={t('finance.monthly')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, left: 12, bottom: 16 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="label" tick={axis} stroke="var(--muted)"><Label value={t('bill.axisMonth')} position="bottom" offset={0} style={axis} /></XAxis>
            <YAxis tick={axis} stroke="var(--muted)" tickFormatter={short} width={56}><Label value={t('bill.axisMoney')} angle={-90} position="left" offset={0} style={{ ...axis, textAnchor: 'middle' }} /></YAxis>
            <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)' }} formatter={(value) => [money(Number(value)), t('s.approvedSpend')]} cursor={{ fill: 'var(--raised)' }} />
            <Bar dataKey="amount" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} maxBarSize={56}>
              <LabelList dataKey="amount" position="top" formatter={(n) => short(Number(n))} style={{ fill: 'var(--ink)', fontSize: 12 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
