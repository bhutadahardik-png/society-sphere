import { LogIn, LogOut, MessageSquareWarning, Phone, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, PageHeader } from '../../components/common/ui';
import { ConfirmDialog } from '../../components/modals/Modal';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { StaffReport } from '../../modules/complaints/Complaints';
import { NewVisitor } from '../../modules/visitors/Visitors';
import { useRun } from '../../modules/shared/Resource';
import * as api from '../../services/api';
import { useDb } from '../../services/store';
import type { Row } from '../../types';
import { clock, day } from '../../utils/format';
import { deniedToShow } from '../../utils/reminders';

/** Listed in the order the watchman has to deal with them. */
const ORDER = ['approved', 'inside', 'waiting'];

export default function WatchmanDashboard() {
  const user = useAuth().user!;
  const db = useDb();
  const { t, v } = useLang();
  const run = useRun();
  const [adding, setAdding] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [phoneOk, setPhoneOk] = useState<Row | null>(null);
  const gate = [
    ...db.visitors.filter((x) => ORDER.includes(x.status)).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)),
    ...deniedToShow(db.visitors, day()),
  ];
  const todo = gate.filter((x) => x.status === 'approved' || x.status === 'inside').length;
  const complaints = db.complaints.filter((c) => c.to === 'watchman' && !['resolved', 'closed'].includes(c.status)).length;
  const mark = (row: Row, patch: Record<string, unknown>, message: string) => run(() => api.update('visitors', row.id, patch), message);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t('dash.hello', { name: user.name.split(' ')[0] })} description={t('dash.watchman')} />
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">{t('dash.atGate')}
        {todo > 0 && <span className="rounded-full bg-danger px-2.5 text-base text-surface" role="status">{t('dash.toRecord', { count: todo })}</span>}
      </h2>
      {!gate.length && <p className="card py-8 text-center text-muted">{t('common.emptyTitle')}</p>}
      <ul className="space-y-3">
        {gate.map((x) => (
          <li key={x.id} className={`card p-4 ${x.status === 'approved' ? 'border-2 !border-success' : x.status === 'inside' ? 'border-2 !border-warning' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg font-bold">{x.name}</p>
                <p className="text-muted">{x.flatId} · {v(x.purpose)}{x.status === 'inside' && x.entryAt && ` · ${t('f.entryAt')}: ${x.entryAt}`}</p>
              </div>
              <Badge status={x.status} />
            </div>
            <div className="mt-3 grid empty:hidden [&>button]:min-h-14 [&>button]:justify-center [&>button]:text-lg">
              {x.status === 'waiting' && <Button variant="secondary" onClick={() => setPhoneOk(x)}><Phone className="size-5" />{t('a.phoneOk')}</Button>}
              {x.status === 'approved' && <Button onClick={() => mark(x, { status: 'inside', entryAt: clock() }, 'done.entry')}><LogIn className="size-5" />{t('a.entry')}</Button>}
              {x.status === 'inside' && <Button variant="danger" onClick={() => mark(x, { status: 'exited', exitAt: clock() }, 'done.exit')}><LogOut className="size-5" />{t('a.exit')}</Button>}
            </div>
          </li>
        ))}
      </ul>


      <div className="mt-6">
      <button type="button" onClick={() => setAdding(true)} className="flex min-h-24 w-full items-center justify-center gap-3 rounded-2xl bg-primary text-2xl font-bold text-on-primary hover:opacity-90">
        <UserPlus className="size-8" />{t('visitor.newEntry')}
      </button>

      <button type="button" onClick={() => setReporting(true)} className="card mt-3 flex min-h-16 w-full items-center justify-center gap-3 text-lg font-bold text-primary hover:border-primary">
        <MessageSquareWarning className="size-6" />{t('complaint.toSecretary')}
      </button>
      </div>

      {complaints > 0 && <Link to="/watchman/complaints" className="card mt-4 flex min-h-14 items-center justify-between p-4 font-semibold hover:border-primary">{t('nav.complaints')}<span className="rounded-full bg-danger px-2.5 text-surface">{complaints}</span></Link>}

      {reporting && <StaffReport onClose={() => setReporting(false)} />}
      {adding && <NewVisitor onClose={() => setAdding(false)} />}
      {phoneOk && (
        <ConfirmDialog message={t('visitor.confirmPhone', { name: phoneOk.name, flat: phoneOk.flatId })} onClose={() => setPhoneOk(null)}
          onConfirm={async () => { const row = phoneOk; setPhoneOk(null); await run(() => api.answerVisitor(row, true), 'done.allowed'); }} />
      )}
    </div>
  );
}
