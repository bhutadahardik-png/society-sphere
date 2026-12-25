import { animate, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Inbox, Loader2, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useLang } from '../../hooks/useLang';

const variants = {
  primary: 'bg-primary text-on-primary hover:opacity-90',
  secondary: 'border border-line bg-surface text-ink hover:bg-raised',
  danger: 'border border-danger/40 text-danger hover:bg-danger/10',
  ghost: 'text-muted hover:bg-raised hover:text-ink',
};

export function Button({ variant = 'primary', loading, small, className = '', children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; loading?: boolean; small?: boolean }) {
  return (
    <button type="button" {...rest} disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 ${small ? 'min-h-9 px-3 text-sm' : 'min-h-11 px-4'} ${variants[variant]} ${className}`}>
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

const tones: Record<string, string> = {
  success: 'bg-success/12 text-success', warning: 'bg-warning/12 text-warning', danger: 'bg-danger/12 text-danger',
  info: 'bg-primary/12 text-primary', neutral: 'bg-raised text-muted',
};
const statusTone: Record<string, string> = {};
Object.entries({
  success: 'active paid verified resolved completed approved occupied available present received inside yes',
  warning: 'pending submitted assigned in_progress medium scheduled in_use reserved expected leave',
  danger: 'overdue rejected high denied critical no maintenance_mode',
  info: 'open low',
}).forEach(([tone, list]) => list.split(' ').forEach((s) => { statusTone[s] = tone; }));

export function Badge({ status, label }: { status: string; label?: string }) {
  const { v } = useLang();
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tones[statusTone[status] ?? 'neutral']}`}><span className="size-1.5 rounded-full bg-current" />{label ?? v(status)}</span>;
}

function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) { setShown(value); return; }
    const controls = animate(0, value, { duration: 0.8, ease: 'easeOut', onUpdate: (n) => setShown(Math.round(n)) });
    return () => controls.stop();
  }, [value, reduced]);
  return <>{format(shown)}</>;
}

export function StatCard({ label, value, money, icon: Icon, index = 0 }: { label: string; value: number; money?: boolean; icon?: LucideIcon; index?: number }) {
  const lang = useLang();
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }} className="card flex items-start justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-1 text-2xl font-bold break-words"><CountUp value={value} format={money ? lang.money : lang.num} /></p>
      </div>
      {Icon && <span className="rounded-lg bg-primary/12 p-2 text-primary"><Icon className="size-5" /></span>}
    </motion.div>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function EmptyState({ title, hint, action }: { title?: string; hint?: string; action?: ReactNode }) {
  const { t } = useLang();
  return (
    <div className="flex flex-col items-center gap-2 p-10 text-center">
      <Inbox className="size-10 text-muted" />
      <p className="font-semibold">{title ?? t('common.emptyTitle')}</p>
      <p className="max-w-sm text-sm text-muted">{hint ?? t('common.emptyHint')}</p>
      {action}
    </div>
  );
}

export const Skeleton = ({ className = 'h-24' }: { className?: string }) => <div className={`animate-pulse rounded-xl bg-raised ${className}`} />;

export function SuccessTick({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
      <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 12 }}>
        <CheckCircle2 className="size-16 text-success" />
      </motion.div>
      <p className="font-semibold">{message}</p>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div role="tablist" className="no-print mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <button key={tab.id} type="button" role="tab" aria-selected={tab.id === value} onClick={() => onChange(tab.id)}
          className={`relative min-h-11 px-4 text-sm font-semibold whitespace-nowrap ${tab.id === value ? 'text-primary' : 'text-muted hover:text-ink'}`}>
          {tab.label}
          {tab.id === value && <motion.span layoutId="tab-line" className="absolute inset-x-2 bottom-0 h-0.5 bg-primary" />}
        </button>
      ))}
    </div>
  );
}
