import { Bar, BarChart, CartesianGrid, Label, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_COLORS } from '../../components/charts/Charts';
import { useLang } from '../../hooks/useLang';
import type { Row } from '../../types';
import { byMonth } from '../../utils/bills';
import { day } from '../../utils/format';

const axis = { fill: 'var(--muted)', fontSize: 12 };

/** Month-wise collection: a chart (x = month, y = rupees) and the same figures written out. */
export function Collection({ bills, payments }: { bills: Row[]; payments: Row[] }) {
  const { t, money, date, lang } = useLang();
  const rows = byMonth(bills, payments, day()).map((r) => ({ ...r, label: date(r.month) }));
  const waiting = rows.some((r) => r.waiting > 0);
  const series: { key: "collected" | "pending" | "waiting"; name: string; color: string }[] = [
    { key: 'collected', name: t('bill.collected'), color: CHART_COLORS[0] },
    { key: 'pending', name: t('bill.pending'), color: CHART_COLORS[2] },
    ...(waiting ? [{ key: 'waiting' as const, name: t('bill.waitingShort'), color: CHART_COLORS[3] }] : []),
  ];
  const short = (n: number) => new Intl.NumberFormat(`${lang}-IN`, { notation: 'compact' }).format(n);
  const sum = (key: 'total' | 'collected' | 'pending' | 'waiting') => rows.reduce((a, r) => a + r[key], 0);
  const cell = 'px-2 py-2 text-right whitespace-nowrap';

  return (
    <section className="card p-4">
      <h2 className="mb-3 font-bold">{t('bill.monthly')}</h2>
      <div className="h-72" role="img" aria-label={t('bill.monthly')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ left: 12, bottom: 16 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="label" tick={axis} stroke="var(--muted)"><Label value={t('bill.axisMonth')} position="bottom" offset={0} style={axis} /></XAxis>
            <YAxis tick={axis} stroke="var(--muted)" tickFormatter={short} width={56}><Label value={t('bill.axisMoney')} angle={-90} position="left" offset={0} style={{ ...axis, textAnchor: 'middle' }} /></YAxis>
            <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)' }} formatter={(value) => money(Number(value))} cursor={{ fill: 'var(--raised)' }} />
            <Legend verticalAlign="top" height={28} />
            {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} stackId="month" fill={s.color} stroke="var(--surface)" strokeWidth={2} maxBarSize={56} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead className="border-b border-line text-muted">
            <tr><th className="px-2 py-2 text-left">{t('bill.axisMonth')}</th><th className={cell}>{t('bill.total')}</th>{series.map((s) => <th key={s.key} className={cell}>{s.name}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.month}><th className="px-2 py-2 text-left font-medium">{r.label}</th><td className={cell}>{money(r.total)}</td>{series.map((s) => <td key={s.key} className={cell}>{money(r[s.key])}</td>)}</tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-line font-bold">
            <tr><th className="px-2 py-2 text-left">{t('bill.total')}</th><td className={cell}>{money(sum('total'))}</td>{series.map((s) => <td key={s.key} className={cell}>{money(sum(s.key))}</td>)}</tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
