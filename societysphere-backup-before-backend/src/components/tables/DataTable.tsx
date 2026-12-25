import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLang } from '../../hooks/useLang';
import type { Row } from '../../types';
import { Button, EmptyState, Skeleton } from '../common/ui';

export interface Column {
  k: string;
  render: (row: Row) => ReactNode;
  /** Plain text for search, sort and CSV. */
  text: (row: Row) => string;
}

interface Props {
  rows: Row[];
  columns: Column[];
  filter?: { k: string; options: { value: string; label: string }[] };
  /** A second drop-down beside the first. */
  extraFilter?: Props['filter'];
  actions?: (row: Row) => ReactNode;
  emptyAction?: ReactNode;
  toolbar?: ReactNode;
  pageSize?: number;
}

export function DataTable({ rows, columns, filter, extraFilter, actions, emptyAction, toolbar, pageSize = 8 }: Props) {
  const { t, lang } = useLang();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState('');
  const [extra, setExtra] = useState('');
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => { const id = setTimeout(() => setReady(true), 220); return () => clearTimeout(id); }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.filter((r) => (!chosen || String(r[filter!.k]) === chosen) && (!extra || String(r[extraFilter!.k]) === extra) && (!q || columns.some((c) => c.text(r).toLowerCase().includes(q))));
    if (sort) {
      const col = columns.find((c) => c.k === sort.k)!;
      list = [...list].sort((a, b) => {
        const x = a[sort.k], y = b[sort.k];
        const diff = typeof x === 'number' && typeof y === 'number' ? x - y
          : /date|month|from|to|closes|registered/i.test(sort.k) ? String(x ?? '').localeCompare(String(y ?? ''))
          : col.text(a).localeCompare(col.text(b), lang, { numeric: true });
        return diff * sort.dir;
      });
    }
    return list;
  }, [rows, columns, query, chosen, extra, sort, filter, extraFilter, lang]);

  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const current = Math.min(page, pages - 1);
  const shown = visible.slice(current * pageSize, (current + 1) * pageSize);

  if (!ready) return <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-64" /></div>;

  return (
    <div className="card overflow-hidden" data-table>
      {/* Every matching record, not just this page, for the read-aloud button. */}
      <ul data-speech hidden>
        <li>{t('common.records', { count: visible.length })}</li>
        {visible.map((row, i) => <li key={row.id}>{i + 1}. {columns.map((c) => `${t(`f.${c.k}`)}: ${c.text(row)}`).join(', ')}</li>)}
      </ul>
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-line p-3">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} placeholder={t('common.search')} aria-label={t('common.search')} className="input pl-9" />
        </div>
        {filter && (
          <select value={chosen} onChange={(e) => { setChosen(e.target.value); setPage(0); }} aria-label={t(`f.${filter.k}`)} className="input !w-auto">
            <option value="">{t('common.all')} – {t(`f.${filter.k}`)}</option>
            {filter.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        )}
        {extraFilter && (
          <select value={extra} onChange={(e) => { setExtra(e.target.value); setPage(0); }} aria-label={t(`f.${extraFilter.k}`)} className="input !w-auto">
            <option value="">{t('common.all')} – {t(`f.${extraFilter.k}`)}</option>
            {extraFilter.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        )}
        {toolbar}
      </div>

      {!shown.length ? (
        <EmptyState action={!rows.length ? emptyAction : undefined} />
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-raised text-muted">
                <tr>
                  {columns.map((c) => (
                    <th key={c.k} scope="col" className="px-4 py-3 font-semibold" aria-sort={sort?.k === c.k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                      <button type="button" className="inline-flex items-center gap-1" onClick={() => setSort((s) => ({ k: c.k, dir: s?.k === c.k && s.dir === 1 ? -1 : 1 }))}>
                        {t(`f.${c.k}`)}
                        {sort?.k === c.k && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                      </button>
                    </th>
                  ))}
                  {actions && <th scope="col" className="no-print px-4 py-3 text-right font-semibold">{t('common.actions')}</th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row.id} className="border-t border-line hover:bg-raised/50">
                    {columns.map((c) => <td key={c.k} className="max-w-72 px-4 py-3 align-middle">{c.render(row)}</td>)}
                    {actions && <td className="no-print px-4 py-2"><div className="flex flex-wrap justify-end gap-1">{actions(row)}</div></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-line md:hidden">
            {shown.map((row) => (
              <li key={row.id} className="space-y-2 p-4">
                <dl className="space-y-1.5 text-sm">
                  {columns.map((c) => (
                    <div key={c.k} className="flex items-start justify-between gap-3">
                      <dt className="text-muted">{t(`f.${c.k}`)}</dt>
                      <dd className="text-right font-medium break-words">{c.render(row)}</dd>
                    </div>
                  ))}
                </dl>
                {actions && <div className="flex flex-wrap gap-2">{actions(row)}</div>}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="no-print flex items-center justify-between border-t border-line px-4 py-2 text-sm text-muted">
        <span>{t('common.records', { count: visible.length })}</span>
        <div className="flex items-center gap-2">
          <Button small variant="ghost" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label={t('common.previous')}><ChevronLeft className="size-4" /></Button>
          <span>{current + 1} / {pages}</span>
          <Button small variant="ghost" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label={t('common.next')}><ChevronRight className="size-4" /></Button>
        </div>
      </div>
    </div>
  );
}
