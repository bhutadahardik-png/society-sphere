import { BellRing, Check, Printer, ReceiptText, X } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Badge, Button, StatCard, SuccessTick } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { PENALTY, penaltyDue, trackDues, wingOf } from '../../utils/bills';
import { day, month } from '../../utils/format';
import { Collection } from './Collection';
import { DemoQr } from './DemoQr';
import { WingButtons, WingTable } from './Wings';
import { useCtx, useRun } from '../shared/Resource';

/** A cheque has a cheque number; other payments have a transaction ID. */
const refKey = (mode?: string) => (mode === 'cheque' ? 'f.chequeNo' : 'f.reference');

export default function Maintenance() {
  const ctx = useCtx('maintenance');
  const { t, v, tx, money, date } = useLang();
  const run = useRun();
  const [paying, setPaying] = useState<{ bill: Row; step: 1 | 2 | 3; mode?: string; scanned?: boolean } | null>(null);
  const [receipt, setReceipt] = useState<Row | null>(null);
  const [review, setReview] = useState<{ payment: Row; approve: boolean } | null>(null);
  const [params] = useSearchParams();
  const [wing, setWing] = useState(params.get('wing') ?? '');
  const [proof, setProof] = useState<string | null>(null);
  const [history, setHistory] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [tab, setTab] = useState<'unpaid' | 'paid'>('unpaid');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(10);
  const resident = ctx.user.role === 'resident';
  const treasurer = ctx.access === 'M';
  const { bills, payments } = ctx.db;

  /** One line for one month's bill, with the single thing that can be done about it. */
  const billLine = (bill: Row) => {
    const penalty = penaltyDue(bill, payments, day());
    const unpaid = bill.status === 'pending' || bill.status === 'overdue';
    return (
      <li key={bill.id} className="flex flex-wrap items-center gap-3 py-3">
        <div className="mr-auto">
          <p className="font-bold">{date(bill.month)} · {money(bill.amount)}</p>
          {unpaid && payments.find((p) => p.billId === bill.id)?.status === 'rejected' && <p className="text-sm font-semibold text-danger">{t('bill.rejected')}</p>}
          {bill.status === 'submitted' && (() => {
            const sent = payments.find((p) => p.billId === bill.id && p.status === 'submitted');
            return sent && <p className="text-sm break-all">{t(refKey(sent.mode))}: <b>{sent.reference}</b> · {v(sent.mode)} · {date(sent.paidOn ?? sent.date)}</p>;
          })()}
          <p className="text-sm text-muted">{t('f.dueDate')}: {date(bill.dueDate)}{penalty > 0 && <span className="font-semibold text-danger"> · {t('f.penalty')}: {money(penalty)}</span>}</p>
        </div>
        <Badge status={bill.status} label={bill.status === 'submitted' ? t('bill.waiting') : undefined} />
        {resident && unpaid && <Button onClick={() => setPaying({ bill, step: 1 })}>{t('a.pay')}</Button>}
        {bill.status === 'paid' && <Button small variant="ghost" onClick={() => setReceipt(bill)}><ReceiptText className="size-4" />{t('bill.receipt')}</Button>}
      </li>
    );
  };
  const billsOf = (flatId: string) => bills.filter((b) => b.flatId === flatId).sort((a, b) => b.month.localeCompare(a.month));

  const residentView = () => {
    const mine = billsOf(ctx.user.flatId!);
    const open = mine.filter((b) => b.status !== 'paid');
    const penalty = mine.reduce((sum, b) => sum + penaltyDue(b, payments, day()), 0);
    const toPay = mine.filter((b) => b.status === 'pending' || b.status === 'overdue').reduce((sum, b) => sum + b.amount + penaltyDue(b, payments, day()), 0);
    const done = mine.filter((b) => b.status === 'paid');
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <section className="card p-5 text-center">
          <p className="text-muted">{t(toPay ? 'bill.youPay' : 'bill.nothing')}</p>
          <p className={`text-4xl font-bold ${toPay ? 'text-danger' : 'text-success'}`}>{money(toPay)}</p>
          {penalty > 0 && <p className="mt-2 font-semibold text-danger">{t('track.yourPenalty', { amount: money(penalty) })}</p>}
          {!toPay && <Button variant="secondary" className="mt-3" onClick={() => run(() => api.addDemoBill(ctx.user.flatId!), 'done.generate')}>{t('bill.addDemo')}</Button>}
        </section>
        {open.length > 0 && <section className="card p-4"><h2 className="font-bold">{t('bill.toPay')}</h2><ul className="divide-y divide-line">{open.map(billLine)}</ul></section>}
        {done.length > 0 && <section className="card p-4"><h2 className="font-bold">{t('bill.paidBills')}</h2><ul className="divide-y divide-line">{done.map(billLine)}</ul></section>}
      </div>
    );
  };

  const societyView = () => {
    // Everything below the wing buttons is narrowed to the chosen wing.
    const inWing = (r: Row) => !wing || wingOf(r.flatId) === wing;
    const wingBills = bills.filter(inWing);
    const rows = trackDues(wingBills, payments, day());
    const nameOf = (flatId: string) => tx(ctx.db.flats.find((f) => f.id === flatId)?.ownerName ?? '');
    const toCheck = payments.filter((p) => p.status === 'submitted' && inWing(p));
    const owing = rows.filter((r) => r.due + r.penalty > 0);
    const clear = rows.filter((r) => r.due + r.penalty === 0 && !toCheck.some((p) => p.flatId === r.flatId));
    const late = owing.filter((r) => r.status !== 'due');
    const found = (tab === 'unpaid' ? owing : clear).filter((r) => `${r.flatId} ${nameOf(r.flatId)}`.toLowerCase().includes(query.trim().toLowerCase()));
    // Total = collected + still to collect + payments waiting to be checked.
    const collected = wingBills.reduce((sum, b) => sum + (b.status === 'paid' ? b.amount : 0) + (b.penaltyPaid ? PENALTY : 0), 0);
    const pending = owing.reduce((sum, r) => sum + r.due + r.penalty, 0);
    const checking = toCheck.reduce((sum, p) => sum + p.amount, 0);
    const noBillsYet = !bills.some((b) => b.month === month());

    const who = (flatId: string) => (
      <button type="button" onClick={() => setHistory(flatId)} className="mr-auto min-w-0 text-left hover:text-primary">
        <span className="block text-lg font-bold">{flatId}</span>
        <span className="block text-sm text-muted">{nameOf(flatId)}</span>
      </button>
    );

    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <WingButtons bills={bills} wing={wing} onChoose={(w) => { setWing(w); setLimit(10); }} />
        <div key={wing} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard index={0} money label={t('bill.totalMoney')} value={collected + pending + checking} />
          <StatCard index={1} money label={t('s.collected')} value={collected} />
          <StatCard index={2} money label={t('s.pendingDues')} value={pending} />
          <StatCard index={3} money label={t('bill.waitingShort')} value={checking} />
        </div>
        {treasurer && (late.length > 0 || noBillsYet) && (
          <div className="flex flex-wrap justify-end gap-2">
            {late.length > 0 && <Button onClick={() => run(async () => { for (const r of late) await api.sendPaymentReminder(r.flatId); }, 'done.reminded')}><BellRing className="size-5" />{t('bill.remindLate', { count: late.length })}</Button>}
            {noBillsYet && <Button variant="secondary" onClick={() => setGenerating(true)}>{t('bill.generate')}</Button>}
          </div>
        )}

        {(treasurer || toCheck.length > 0) && (
          <section className={`card p-4 ${toCheck.length ? 'border-2 !border-warning' : ''}`}>
            <h2 className="font-bold">{t('bill.toApprove')} ({toCheck.length})</h2>
            {!toCheck.length && <p className="py-2 text-sm text-muted">{t('bill.noneToApprove')}</p>}
            <ul className="divide-y divide-line">
              {toCheck.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-2 py-3">
                  {who(p.flatId)}
                  {p.proof && (
                    <button type="button" onClick={() => setProof(p.proof)} aria-label={t('bill.viewProof')} title={t('bill.viewProof')}>
                      <img src={p.proof} alt={t('f.proof')} className="size-14 rounded-lg border border-line object-cover" />
                    </button>
                  )}
                  <span className="text-right"><b className="block text-lg">{money(p.amount)}</b></span>
                  <dl className="order-last grid w-full gap-x-4 gap-y-1 rounded-lg bg-raised p-3 text-sm sm:grid-cols-2">
                    {[[refKey(p.mode), p.reference], ['f.mode', v(p.mode)], ['f.paidOn', date(p.paidOn ?? p.date)], ...(p.note ? [['f.note', p.note]] : [])].map(([k, value]) => (
                      <div key={k} className="flex gap-2"><dt className="text-muted">{t(k)}:</dt><dd className="font-semibold break-all">{value}</dd></div>
                    ))}
                  </dl>
                  {treasurer && (
                    <>
                      <Button onClick={() => setReview({ payment: p, approve: true })}><Check className="size-5" />{t('a.approve')}</Button>
                      <Button variant="danger" onClick={() => setReview({ payment: p, approve: false })}><X className="size-5" />{t('a.reject')}</Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <h2 className="text-lg font-bold">{wing ? t('bill.wing', { wing }) : t('bill.allWings')}</h2>
        <div className="grid grid-cols-2 gap-2">
          {([['unpaid', 'bill.notPaid', owing.length], ['paid', 'bill.allPaid', clear.length]] as const).map(([id, label, count]) => (
            <Button key={id} variant={tab === id ? 'primary' : 'secondary'} aria-pressed={tab === id} onClick={() => { setTab(id); setLimit(10); }}>{t(label)} ({count})</Button>
          ))}
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('bill.find')} aria-label={t('bill.find')} className="min-h-12 w-full rounded-lg border border-line bg-surface px-4" />

        <ul className="space-y-2">
          {found.slice(0, limit).map((r) => (
            <li key={r.flatId} className="card flex flex-wrap items-center gap-3 p-4">
              {who(r.flatId)}
              {r.due + r.penalty > 0 ? (
                <>
                  <span className="text-right">
                    <b className="block text-xl">{money(r.due + r.penalty)}</b>
                    <span className={`text-xs font-semibold ${r.status === 'due' ? 'text-muted' : 'text-danger'}`}>{v(r.status === 'due' ? 'due' : 'delayed')}{r.penalty > 0 && ` · ${t('f.penalty')} ${money(r.penalty)}`}</span>
                  </span>
                  {treasurer && (
                    <>
                      <Button variant="secondary" onClick={() => run(() => api.sendPaymentReminder(r.flatId), 'done.reminded')}><BellRing className="size-5" />{t('bill.remind')}</Button>
                    </>
                  )}
                </>
              ) : <Badge status="paid" />}
            </li>
          ))}
        </ul>
        {!found.length && <p className="card py-8 text-center text-muted">{t('common.emptyTitle')}</p>}
        {found.length > limit && <div className="flex justify-center"><Button variant="secondary" onClick={() => setLimit(limit + 10)}>{t('bill.more', { count: found.length - limit })}</Button></div>}

        <Collection bills={wingBills} payments={payments} />
        <WingTable bills={bills} payments={payments} wing={wing} />
      </div>
    );
  };

  return (
    <>
      {resident ? residentView() : societyView()}

      {history && (
        <Modal title={`${history} – ${t('bill.history')}`} onClose={() => setHistory(null)}>
          <ul className="divide-y divide-line">{billsOf(history).map(billLine)}</ul>
        </Modal>
      )}
      {proof && (
        <Modal title={t('f.proof')} onClose={() => setProof(null)}>
          <img src={proof} alt={t('f.proof')} className="mx-auto max-h-[60vh] rounded-lg" />
        </Modal>
      )}
      {paying && (
        <Modal title={t('bill.payTitle')} onClose={() => setPaying(null)}>
          <p className="mb-3 rounded-lg bg-warning/12 p-3 text-sm text-warning">{t('bill.demoNotice')}</p>
          {paying.step < 3 && <p className="mb-3 text-sm font-semibold text-muted">{t('common.step', { n: paying.step + (paying.scanned ? 1 : 0), total: paying.mode === 'upi' ? 3 : 2 })}</p>}
          {paying.step === 1 && (
            <>
              <dl className="space-y-2">
                {[['f.flatId', paying.bill.flatId], ['f.month', date(paying.bill.month)], ['f.dueDate', date(paying.bill.dueDate)], ['f.amount', money(paying.bill.amount)], ['f.penalty', money(penaltyDue(paying.bill, payments, day()))], ['bill.total', money(paying.bill.amount + penaltyDue(paying.bill, payments, day()))]].map(([k, value]) => (
                  <div key={k} className="flex justify-between"><dt className="text-muted">{t(k)}</dt><dd className="font-bold">{value}</dd></div>
                ))}
              </dl>
              <p className="mt-4 mb-2 text-sm font-semibold">{t('f.mode')}</p>
              <div className="grid grid-cols-3 gap-2">
                {['upi', 'bank', 'cheque'].map((mode) => <Button key={mode} onClick={() => setPaying({ ...paying, step: 2, mode, scanned: false })}>{v(mode)}</Button>)}
              </div>
            </>
          )}
          {paying.step === 2 && paying.mode === 'upi' && !paying.scanned && (
            <>
              <DemoQr amount={money(paying.bill.amount + penaltyDue(paying.bill, payments, day()))} />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setPaying({ ...paying, step: 1, mode: undefined })}>{t('common.previous')}</Button>
                <Button onClick={() => setPaying({ ...paying, scanned: true })}>{t('bill.havePaid')}</Button>
              </div>
            </>
          )}
          {paying.step === 2 && (paying.mode !== 'upi' || paying.scanned) && (
            <FormBuilder initial={{ paidOn: day() }} submitLabel={t('bill.submit')} onCancel={() => setPaying(paying.scanned ? { ...paying, scanned: false } : { ...paying, step: 1, mode: undefined })}
              fields={[{ k: 'reference', label: refKey(paying.mode) }, { k: 'paidOn', type: 'date' }, { k: 'note', optional: true }, { k: 'proof', type: 'photo' }]}
              onSubmit={async (values) => {
                if (await run(() => api.submitPayment(paying.bill, paying.mode!, values.reference, values.proof, values.paidOn, values.note), 'done.pay')) setPaying({ ...paying, step: 3, scanned: false });
              }} />
          )}
          {paying.step === 3 && <><SuccessTick message={t('bill.submitted')} /><div className="flex justify-center"><Button onClick={() => setPaying(null)}>{t('common.close')}</Button></div></>}
        </Modal>
      )}

      {receipt && (() => {
        const payment = ctx.db.payments.find((p) => p.billId === receipt.id && p.status === 'verified');
        return (
          <Modal title={t('bill.receipt')} onClose={() => setReceipt(null)}>
            <div id="print-area">
              <p className="text-xl font-bold">Green Valley Residency</p>
              <p className="mb-4 text-sm text-muted">{t('bill.demoReceipt')}</p>
              <dl className="space-y-2 text-sm">
                {[['f.id', receipt.id], ['f.flatId', receipt.flatId], ['f.month', date(receipt.month)], ['f.amount', money(payment?.amount ?? receipt.amount)], ['f.mode', payment ? v(payment.mode) : '—'], [refKey(payment?.mode), payment?.reference ?? '—'], ['f.paidOn', date(payment?.paidOn ?? payment?.date)]].map(([k, value]) => (
                  <div key={k} className="flex justify-between gap-3 border-b border-line pb-1"><dt className="text-muted">{t(k)}</dt><dd className="font-semibold break-all">{value}</dd></div>
                ))}
              </dl>
            </div>
            <div className="no-print mt-5 flex justify-end"><Button onClick={() => window.print()}><Printer className="size-4" />{t('common.print')}</Button></div>
          </Modal>
        );
      })()}

      {review && (
        <ConfirmDialog danger={!review.approve} message={t(review.approve ? 'bill.confirmVerify' : 'bill.confirmReject', { flat: review.payment.flatId, amount: money(review.payment.amount) })}
          onClose={() => setReview(null)}
          onConfirm={async () => { const r = review; setReview(null); await run(() => api.reviewPayment(r.payment, r.approve), r.approve ? 'done.verify' : 'done.reject'); }} />
      )}
      {generating && (
        <ConfirmDialog message={t('bill.confirmGenerate', { month: date(month()) })} onClose={() => setGenerating(false)}
          onConfirm={async () => {
            setGenerating(false);
            await run(async () => { if (!(await api.generateBills())) throw new Error('billsExist'); }, 'done.generate');
          }} />
      )}
    </>
  );
}
