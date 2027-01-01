import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft, Bell, Building, ClipboardList, DoorOpen, Home, LogOut, Megaphone, Menu, MessageSquareWarning, ReceiptIndianRupee, Settings, Siren, Trophy,
  Users, Wallet, X, type LucideIcon,
  CalendarCheck, CircleParking, FileText, Vote,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Avatar } from '../components/common/Avatar';
import { ReadAloud } from '../components/common/ReadAloud';
import { ConfirmDialog } from '../components/modals/Modal';
import { LanguageSelect, ThemeToggle } from '../components/navigation/Preferences';
import { Assistant } from '../components/assistant/Assistant';
import { ReminderPopup } from '../components/notifications/ReminderPopup';
import { GateBar } from '../components/notifications/GateBar';
import { VisitorAlert } from '../components/notifications/VisitorAlert';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../hooks/useLang';
import { navigation } from '../routes/navigation';
import { accessFor, roleSlug } from '../routes/permissions';
import { useDb } from '../services/store';
import { myNotifications } from '../utils/notifications';
import { Brand } from './AuthLayout';

export const ICONS: Record<string, LucideIcon> = {
  bookings: CalendarCheck, polls: Vote, parking: CircleParking, documents: FileText,
  overview: Home, championship: Trophy, visitors: DoorOpen, society: Building, residents: Users, maintenance: ReceiptIndianRupee, finance: Wallet,
  complaints: MessageSquareWarning, notices: Megaphone, notifications: Bell, settings: Settings, emergency: Siren,
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { t, v, lang } = useLang();
  const db = useDb();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  if (!user) return null;

  const today = new Date().toLocaleDateString(`${lang}-IN`, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  const base = `/${roleSlug[user.role]}`;
  const unread = myNotifications(db.notifications, user).filter((n) => !n.readBy.includes(user.id)).length;
  const link = (module: string, to: string) => {
    const Icon = ICONS[module] ?? ClipboardList;
    return (
      <NavLink key={module} to={to} end={module === 'overview'}
        className={({ isActive }) => `flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-primary text-on-primary' : 'text-muted hover:bg-raised hover:text-ink'}`}>
        <Icon className="size-4 shrink-0" />{t(`nav.${module}`)}
      </NavLink>
    );
  };
  const sidebar = (
    <nav aria-label={t('common.menu')} className="flex h-full flex-col gap-4 overflow-y-auto p-3">
      <div className="px-2 pt-1"><Brand /></div>
      {link('overview', base)}
      {navigation[user.role].filter((m) => accessFor(user.role, m)).map((m) => link(m, `${base}/${m}`))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="no-print sticky top-0 hidden h-screen border-r border-line bg-surface lg:block">{sidebar}</aside>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setOpen(false)}>
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'tween', duration: 0.22 }} className="relative h-full w-72 max-w-[85vw] bg-surface" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setOpen(false)} aria-label={t('common.close')} className="absolute top-3 right-3 rounded-lg p-2 hover:bg-raised"><X className="size-5" /></button>
              {sidebar}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-surface/95 px-3 py-2 backdrop-blur sm:px-6">
          <button type="button" onClick={() => setOpen(true)} aria-label={t('common.menu')} className="grid size-11 place-items-center rounded-lg hover:bg-raised lg:hidden"><Menu className="size-5" /></button>
          <Link to={`${base}/settings`} aria-label={t('settings.profile')} className="hidden shrink-0 rounded-full sm:block"><Avatar user={user} /></Link>
          <div className="mr-auto min-w-0">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="truncate text-xs text-muted">{v(user.role)}</p>
          </div>
          <p className="hidden text-xs font-medium text-muted sm:block">{today}</p>
          <div className="hidden sm:block"><LanguageSelect /></div>
          <ReadAloud target={() => document.querySelector('main')} />
          <ThemeToggle />
          <Link to={`${base}/notifications`} aria-label={t('nav.notifications')} className="relative grid size-11 place-items-center rounded-lg border border-line hover:bg-raised">
            <Bell className="size-5" />
            {unread > 0 && <motion.span key={unread} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-danger px-1 text-xs font-bold text-surface">{unread}</motion.span>}
          </Link>
          <button type="button" onClick={() => setLeaving(true)} aria-label={t('auth.logout')} title={t('auth.logout')} className="grid size-11 place-items-center rounded-lg border border-line hover:bg-raised"><LogOut className="size-5" /></button>
        </header>
        <GateBar />
        <div className="no-print flex items-center justify-between gap-2 px-3 pt-2 sm:hidden"><p className="text-xs font-medium text-muted">{today}</p><LanguageSelect /></div>
        <motion.main key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="mx-auto max-w-7xl p-3 pb-24 sm:p-6 sm:pb-24">
          {pathname.replace(/\/+$/, '') !== base && (
            <Link to={base} className="no-print mb-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:bg-raised">
              <ArrowLeft className="size-4" />{t('common.backToDashboard')}
            </Link>
          )}
          <Outlet />
        </motion.main>
      </div>
      <ReminderPopup />
      <VisitorAlert />
      <Assistant />
      {leaving && <ConfirmDialog message={t('auth.confirmLogout')} onClose={() => setLeaving(false)} onConfirm={logout} />}
    </div>
  );
}
