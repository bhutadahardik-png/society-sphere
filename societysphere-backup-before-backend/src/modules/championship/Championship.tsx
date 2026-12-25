/** Flats ranked by the fewest complaints raised about them during the six-month season. */
import { Trophy } from 'lucide-react';
import { useState } from 'react';
import { Tabs } from '../../components/common/ui';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';
import { rankFlats, SEASON_END, SEASON_START } from '../../utils/championship';
import { wingOf } from '../../utils/bills';
import { useColumns } from '../shared/cells';

export default function Championship() {
  const db = useDb();
  const { t, date } = useLang();
  const { columns } = useColumns();
  const [wing, setWing] = useState('all');
  const rows = rankFlats(db.flats, db.complaints);
  const wings = [...new Set(rows.map((r) => wingOf(r.flatId)))].sort();
  const inWing = (w: string) => rows.filter((r) => w === 'all' || wingOf(r.flatId) === w);
  const total = (w: string) => inWing(w).reduce((sum, r) => sum + r.complaintCount, 0);

  return (
    <div className="space-y-4">
      <p className="card flex items-center gap-3 p-4 font-semibold">
        <Trophy className="size-6 shrink-0 text-warning" />
        <span>{t('championship.period', { from: date(SEASON_START), to: date(SEASON_END) })}</span>
      </p>
      <Tabs value={wing} onChange={setWing} tabs={['all', ...wings].map((w) => ({ id: w, label: `${w === 'all' ? t('bill.allWings') : t('bill.wing', { wing: w })} (${total(w)})` }))} />
      <p className="text-sm text-muted">{t('championship.total', { count: total(wing) })}</p>
      <DataTable key={wing} rows={inWing(wing)} columns={columns(['rank', 'flatId', 'ownerName', 'complaintCount'])} pageSize={20} />
      <p className="card p-4 text-center font-bold text-primary">{t('championship.prize', { date: date(SEASON_END) })}</p>
    </div>
  );
}
