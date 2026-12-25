import { motion } from 'motion/react';
import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, EmptyState } from '../../components/common/ui';
import { useLang } from '../../hooks/useLang';
import { accessFor, roleSlug } from '../../routes/permissions';
import * as api from '../../services/api';
import { useDb } from '../../services/store';
import { useAuth } from '../../context/AuthContext';
import { myNotifications } from '../../utils/notifications';

export default function Notifications() {
  const user = useAuth().user!;
  const db = useDb();
  const { t, date } = useLang();
  const list = myNotifications(db.notifications, user);
  const read = (n: (typeof list)[number]) => !n.readBy.includes(user.id) && api.update('notifications', n.id, { readBy: [...n.readBy, user.id] });
  const unread = list.filter((n) => !n.readBy.includes(user.id));

  return (
    <>
      {unread.length > 0 && <div className="mb-3 flex justify-end"><Button variant="secondary" onClick={async () => { for (const n of unread) await read(n); }}>{t('notify.markAll')}</Button></div>}
      <div className="card divide-y divide-line">
        {!list.length && <EmptyState />}
        {list.map((n, i) => (
          <motion.div key={n.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }} className="flex flex-wrap items-center gap-3 p-4">
            <Bell className={`size-5 ${n.readBy.includes(user.id) ? 'text-muted' : 'text-primary'}`} />
            <div className="min-w-0 flex-1">
              <p className={n.readBy.includes(user.id) ? 'text-muted' : 'font-semibold'}>{t(`notify.${n.key}`)}</p>
              <p className="text-sm text-muted">{date(n.date)}</p>
            </div>
            {accessFor(user.role, n.module) && <Link to={`/${roleSlug[user.role]}/${n.module}`} onClick={() => void read(n)} className="rounded-lg px-3 py-2 text-sm font-semibold text-primary hover:bg-raised">{t('common.open')}</Link>}
          </motion.div>
        ))}
      </div>
    </>
  );
}
