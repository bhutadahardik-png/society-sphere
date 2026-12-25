import { useLang } from '../../hooks/useLang';
import type { Row } from '../../types';
import { byMonth, wingOf } from '../../utils/bills';
import { day } from '../../utils/format';

const wingsOf = (bills: Row[]) => [...new Set(bills.map((b) => wingOf(b.flatId)))].sort();

/** Choosing a wing narrows the whole page to it. */
export function WingButtons({ bills, wing, onChoose }: { bills: Row[]; wing: string; onChoose: (wing: string) => void }) {
  const { t } = useLang();
  return (
    <div className="flex flex-wrap gap-2">
      {['', ...wingsOf(bills)].map((w) => (
        <button key={w} type="button" aria-pressed={wing === w} onClick={() => onChoose(w)}
          className={`min-h-12 flex-1 rounded-lg border px-4 font-semibold ${wing === w ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface hover:border-primary'}`}>
          {w ? t('bill.wing', { wing: w }) : t('bill.allWings')}
        </button>
      ))}
    </div>
  );
}

/** Each wing's collection side by side. */
export function WingTable({ bills, payments, wing }: { bills: Row[]; payments: Row[]; wing: string }) {
  const { t, money } = useLang();
  const wings = wingsOf(bills);
  const totals = (list: Row[]) => byMonth(list, payments, day()).reduce(
    (a, r) => ({ total: a.total + r.total, collected: a.collected + r.collected, pending: a.pending + r.pending }),
    { total: 0, collected: 0, pending: 0 },
  );
  const cell = 'px-2 py-2 text-right whitespace-nowrap';

  return (
    <section className="card p-4">
      <h2 className="mb-2 font-bold">{t('bill.wingWise')}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead className="border-b border-line text-muted">
            <tr><th className="px-2 py-2 text-left">{t('bill.wingHead')}</th><th className={cell}>{t('bill.total')}</th><th className={cell}>{t('bill.collected')}</th><th className={cell}>{t('bill.pending')}</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {wings.map((w) => {
              const sum = totals(bills.filter((b) => wingOf(b.flatId) === w));
              return (
                <tr key={w} className={wing === w ? 'bg-raised font-bold' : ''}>
                  <th className="px-2 py-2 text-left font-medium">{t('bill.wing', { wing: w })}</th>
                  <td className={cell}>{money(sum.total)}</td><td className={`${cell} text-success`}>{money(sum.collected)}</td><td className={`${cell} text-danger`}>{money(sum.pending)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
