/** Shared frame for the six role dashboards. */
import { motion } from 'motion/react';
import { X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, StatCard } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../hooks/useLang';
import { ICONS } from '../layouts/DashboardLayout';
import { roleSlug } from '../routes/permissions';
import type { Row } from '../types';

export interface Stat { label: string; value: number; money?: boolean; icon?: LucideIcon }

export function DashboardShell({ stats, quick, children }: { stats: Stat[]; quick: string[]; children?: ReactNode }) {
  const user = useAuth().user!;
  const { t } = useLang();
  const key = `ss.onboard.${user.id}`;
  const [tour, setTour] = useState(() => !localStorage.getItem(key));
  return (
    <>
      <PageHeader title={t('dash.hello', { name: user.name.split(' ')[0] })} description={t(`dash.${user.role}`)} />
      {tour && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="card mb-4 flex items-start gap-3 border-primary p-4">
          <div className="grow">
            <p className="font-bold">{t('onboard.title')}</p>
            <ol className="mt-1 list-decimal pl-5 text-sm text-muted">
              <li>{t('onboard.step1')}</li><li>{t('onboard.step2')}</li><li>{t('onboard.step3')}</li>
            </ol>
          </div>
          <button type="button" aria-label={t('common.close')} onClick={() => { localStorage.setItem(key, '1'); setTour(false); }} className="rounded-lg p-2 hover:bg-raised"><X className="size-4" /></button>
        </motion.div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s, i) => <StatCard key={s.label} index={i} label={t(s.label)} value={s.value} money={s.money} icon={s.icon} />)}
      </div>
      <section className="mt-4">
        <h2 className="mb-2 font-bold">{t('dash.quick')}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quick.map((module) => {
            const Icon = ICONS[module];
            return (
              <Link key={module} to={`/${roleSlug[user.role]}/${module}`} className="card flex min-h-20 flex-col items-center justify-center gap-2 p-3 text-center text-sm font-semibold transition hover:-translate-y-0.5 hover:border-primary">
                <Icon className="size-6 text-primary" />{t(`nav.${module}`)}
              </Link>
            );
          })}
        </div>
      </section>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">{children}</div>
    </>
  );
}

export function ListCard({ title, module, rows, render }: { title: string; module: string; rows: Row[]; render: (row: Row) => ReactNode }) {
  const user = useAuth().user!;
  const { t } = useLang();
  return (
    <section className="card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-bold">{title}</h2>
        <Link to={`/${roleSlug[user.role]}/${module}`} className="text-sm font-semibold text-primary hover:underline">{t('common.viewAll')}</Link>
      </div>
      {!rows.length && <p className="py-6 text-center text-sm text-muted">{t('common.emptyTitle')}</p>}
      <ul className="divide-y divide-line">{rows.slice(0, 5).map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">{render(r)}</li>)}</ul>
    </section>
  );
}
