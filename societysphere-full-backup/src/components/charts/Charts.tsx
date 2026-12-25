import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useLang } from '../../hooks/useLang';

export const CHART_COLORS = ['#3b63e0', '#0d9488', '#d97706', '#9333ea', '#db2777', '#64748b'];
const tooltipStyle = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)' };
const axis = { fill: 'var(--muted)', fontSize: 12 };

export function ChartCard({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <section className="card p-4" aria-label={title}>
      <h2 className="mb-3 font-bold">{title}</h2>
      <div className="h-64"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
    </section>
  );
}

export function Bars({ title, data, series, money }: { title: string; data: Record<string, unknown>[]; series: { key: string; name: string }[]; money?: boolean }) {
  const lang = useLang();
  const format = (n: number) => (money ? lang.money(n) : lang.num(n));
  const short = (n: number) => new Intl.NumberFormat(`${lang.lang}-IN`, { notation: 'compact' }).format(n);
  return (
    <ChartCard title={title}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
        <XAxis dataKey="label" tick={axis} />
        <YAxis tick={axis} tickFormatter={short} width={48} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => format(Number(value))} cursor={{ fill: 'var(--raised)' }} />
        {series.length > 1 && <Legend />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={CHART_COLORS[i]} radius={[4, 4, 0, 0]} />)}
      </BarChart>
    </ChartCard>
  );
}

export function Donut({ title, data, money }: { title: string; data: { label: string; value: number }[]; money?: boolean }) {
  const lang = useLang();
  return (
    <ChartCard title={title}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="label" innerRadius="55%" outerRadius="80%" paddingAngle={2}>
          {data.map((d, i) => <Cell key={d.label} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => (money ? lang.money(Number(value)) : lang.num(Number(value)))} />
        <Legend />
      </PieChart>
    </ChartCard>
  );
}
