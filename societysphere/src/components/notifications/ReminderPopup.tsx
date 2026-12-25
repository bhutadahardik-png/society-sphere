import { BellRing, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { roleSlug } from '../../routes/permissions';
import { remindComplaint } from '../../services/api';
import { useDb } from '../../services/store';
import { COMPLAINT_EVERY, reminders, type Reminder } from '../../utils/reminders';
import { Button } from '../common/ui';
import { Modal } from '../modals/Modal';

const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? '') as T; } catch { return fallback; }
};
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
};

/** Notices and documents pop up once; open complaints every 10 hours until resolved; pending work every 4. */
export function ReminderPopup() {
  const user = useAuth().user!;
  const db = useDb();
  const { t, tx, date } = useLang();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [items, setItems] = useState<Reminder[]>([]);
  const [tick, setTick] = useState(0);
  const seenKey = `ss_seen_${user.id}`;
  const lastKey = `ss_remind_${user.id}`;

  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const page = pathname.split('/')[2];
    let seen = read<string[]>(seenKey, []);
    // Opening a page counts as having seen its one-time items.
    const viewed = reminders(db, user, seen).filter((r) => !r.every && r.module === page).map((r) => r.key);
    if (viewed.length) write(seenKey, (seen = [...seen, ...viewed]));

    // When each repeating item last popped up.
    const last = read<Record<string, number>>(lastKey, {});
    const now = Date.now();
    const due = reminders(db, user, seen).filter((r) => r.module !== page && (!r.every || now - (last[r.key] ?? 0) >= r.every));
    if (!due.length) return;
    write(seenKey, [...seen, ...due.filter((r) => !r.every).map((r) => r.key)]);
    write(lastKey, { ...last, ...Object.fromEntries(due.filter((r) => r.every).map((r) => [r.key, now])) });
    // A complaint that is still open after 10 hours also goes back to the top of the notifications.
    due.filter((r) => r.every === COMPLAINT_EVERY && last[r.key]).forEach((r) => remindComplaint(r.key, user, r.title));
    setItems((open) => [...due, ...open.filter((o) => !due.some((r) => r.key === o.key))]);
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try { new Notification('SocietySphere', { body: t('remind.body', { count: due.length }), tag: 'societysphere' }); } catch { /* not supported on this device */ }
    }
  }, [db, user, pathname, tick, seenKey, lastKey, t]);

  // A guest at the gate comes first: this popup steps aside until the guest is answered.
  const guestWaiting = user.role === 'resident' && db.visitors.some((x) => x.status === 'waiting' && x.flatId === user.flatId);
  // Drop anything that has been dealt with while the popup was open.
  const live = new Set(reminders(db, user, []).map((r) => r.key));
  const shown = items.filter((r) => live.has(r.key));

  if (!shown.length || guestWaiting) return null;
  const open = (module: string) => { setItems([]); navigate(`/${roleSlug[user.role]}/${module}`); };

  return (
    <Modal title={t('remind.title')} onClose={() => setItems([])}>
      <BellRing className="mx-auto mb-3 size-10 text-warning" aria-hidden="true" />
      <ul className="max-h-72 divide-y divide-line overflow-y-auto">
        {shown.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-3 py-2.5">
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-muted">{t(`nav.${r.module}`)}{r.date && ` · ${date(r.date)}`}</span>
              <span className="font-semibold">{r.title ? tx(r.title) : t('remind.pending', { count: r.count })}</span>
            </span>
            <Button small variant="secondary" onClick={() => open(r.module)}>{t('common.open')}</Button>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {typeof Notification !== 'undefined' && Notification.permission === 'default' && (
          <Button variant="secondary" onClick={async () => { await Notification.requestPermission(); setItems([]); }}>{t('remind.allow')}</Button>
        )}
        <Button onClick={() => setItems([])}><X className="size-4" />{t('common.close')}</Button>
      </div>
    </Modal>
  );
}
