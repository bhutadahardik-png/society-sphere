import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLang } from '../../hooks/useLang';
import { ReadAloud } from '../common/ReadAloud';
import { Button } from '../common/ui';

export function Modal({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useLang();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current?.();
      if (e.key !== 'Tab' || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, a[href]');
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; previous?.focus(); };
  }, []);

  return createPortal(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`fixed inset-0 ${onClose ? 'z-50' : 'z-[60]'} flex items-end justify-center bg-black/50 sm:items-center sm:p-4`} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <motion.div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        initial={{ y: 24, scale: 0.98 }} animate={{ y: 0, scale: 1 }}
        className={`card flex max-h-[92vh] w-full flex-col outline-none ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 className="mr-auto text-lg font-bold">{title}</h2>
          <ReadAloud className="" target={() => panel.current} />
          {onClose && <button type="button" onClick={onClose} aria-label={t('common.close')} className="no-print rounded-lg p-2 text-muted hover:bg-raised"><X className="size-5" /></button>}
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

export function ConfirmDialog({ message, onConfirm, onClose, danger, busy }: { message: string; onConfirm: () => void; onClose: () => void; danger?: boolean; busy?: boolean }) {
  const { t } = useLang();
  return (
    <Modal title={t('common.confirmTitle')} onClose={onClose}>
      <p>{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>{t('common.confirm')}</Button>
      </div>
    </Modal>
  );
}
