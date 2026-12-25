import { Check, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { useRing } from '../../hooks/useRing';
import { BellRing } from 'lucide-react';
import { motion } from 'motion/react';
import { useRun } from '../../modules/shared/Resource';
import { answerVisitor } from '../../services/api';
import { useDb } from '../../services/store';
import { Modal } from '../modals/Modal';
import { Button } from '../common/ui';

/**
 * Pops up on the flat member's screen as soon as the watchman sends a guest's details.
 * It cannot be closed: it goes only when the visitor is allowed or denied.
 */
export function VisitorAlert() {
  const user = useAuth().user!;
  const db = useDb();
  const run = useRun();
  const { t, v } = useLang();
  const visitor = user.role === 'resident'
    ? db.visitors.find((x) => x.status === 'waiting' && x.flatId === user.flatId)
    : undefined;
  useRing(visitor?.id, t('visitor.atGate'));
  if (!visitor) return null;
  const answer = (allow: boolean) => run(() => answerVisitor(visitor, allow), allow ? 'done.allowed' : 'done.denied');

  return (
    <Modal key={visitor.id} title={t('visitor.atGate')}>
      <motion.div aria-hidden="true" animate={{ rotate: [0, -20, 20, -14, 14, 0] }} transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 1.2 }} className="mx-auto mb-2 w-fit text-warning">
        <BellRing className="size-10" />
      </motion.div>
      {visitor.photo && <img src={visitor.photo} alt={visitor.name} className="mx-auto mb-3 max-h-44 rounded-xl" />}
      <p className="text-center text-2xl font-bold">{visitor.name}</p>
      <p className="text-center text-muted">{v(visitor.purpose)} · {visitor.time}</p>
      <p className="mt-1 text-center"><a href={`tel:${visitor.phone}`} className="font-semibold text-primary">{visitor.phone}</a>{visitor.vehicle && ` · ${visitor.vehicle}`}</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="danger" onClick={() => answer(false)}><X className="size-5" />{t('a.deny')}</Button>
        <Button onClick={() => answer(true)}><Check className="size-5" />{t('a.allow')}</Button>
      </div>
    </Modal>
  );
}
