import { Badge } from '../../components/common/ui';
import type { Column } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';

const MONEY = ['amount', 'cost', 'charge', 'budget', 'salary', 'allocated', 'spent', 'remaining', 'rate'];
const DATES = ['date', 'dueDate', 'moveInDate', 'from', 'closes', 'registered', 'month'];
const BADGES = ['status', 'priority', 'verification', 'severity', 'idProof', 'agreement', 'noc'];
const CODES = ['category', 'job', 'kind', 'mode', 'residentType', 'visitorType', 'slot', 'facility', 'relation', 'shift', 'service', 'direction', 'vehicleType', 'access', 'role', 'purpose', 'occasion', 'flatType', 'to', 'writtenBy'];
const NUMBERS = ['rank', 'complaintCount', 'units', 'litres', 'guests', 'power', 'flats', 'area', 'floor', 'rating', 'capacity', 'participants'];

/** Formats a stored value according to its field name. */
export function useColumns() {
  const lang = useLang();
  const format = (k: string, value: any): string => {
    if (value === undefined || value === null || value === '') return '—';
    if (MONEY.includes(k)) return lang.money(value);
    if (DATES.includes(k)) return lang.date(value);
    if (BADGES.includes(k) || CODES.includes(k)) return lang.v(value);
    if (NUMBERS.includes(k) && typeof value === 'number') return lang.num(value);
    return lang.tx(value);
  };
  const columns = (keys: string[]): Column[] => keys.map((k) => ({
    k,
    text: (row) => format(k, row[k]),
    render: (row) => (BADGES.includes(k) && row[k]
      ? <><Badge status={row[k]} />{k === 'status' && row.remark && <span className="mt-1 block max-w-56 text-xs text-muted">{lang.t('f.remark')}: {row.remark}</span>}</>
      : format(k, row[k])),
  }));
  return { columns, format };
}
