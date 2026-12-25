import type { Lang, Text } from '../types';

const locale: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

export const money = (value: number, lang: Lang) =>
  new Intl.NumberFormat(locale[lang], { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

export const num = (value: number, lang: Lang) => new Intl.NumberFormat(locale[lang]).format(value || 0);

export const date = (value: string | undefined, lang: Lang) => {
  if (!value) return '—';
  const parsed = new Date(value.length === 7 ? `${value}-01` : value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(locale[lang], value.length === 7
    ? { month: 'long', year: 'numeric' }
    : { day: 'numeric', month: 'short', year: 'numeric' }).format(parsed);
};

export const tx = (value: Text | undefined, lang: Lang): string =>
  value == null ? '' : typeof value === 'object' ? value[lang] : String(value);

/** YYYY-MM-DD relative to today, so demo data never looks old. */
export const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const month = (offset = 0) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const clock = () => new Date().toTimeString().slice(0, 5);

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const escape = (cell: string | number) => {
    let s = String(cell ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  // The BOM lets Excel read Hindi and Marathi text correctly.
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
