import { BellRing } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { useDb } from '../../services/store';

/** Keeps unrecorded entries and exits in front of the watchman on every other page. */
export function GateBar() {
  const user = useAuth().user!;
  const { visitors } = useDb();
  const { t } = useLang();
  const { pathname } = useLocation();
  const count = visitors.filter((v) => v.status === 'approved' || v.status === 'inside').length;
  if (user.role !== 'watchman' || pathname === '/watchman' || !count) return null;
  return (
    <Link to="/watchman" className="no-print flex min-h-12 items-center justify-center gap-2 bg-danger px-3 font-bold text-surface">
      <BellRing className="size-5" />{t('dash.toRecord', { count })} — {t('common.open')}
    </Link>
  );
}
