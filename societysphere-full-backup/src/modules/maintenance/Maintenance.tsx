import { Printer, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { Button, StatCard, SuccessTick, Tabs } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { DataTable } from '../../components/tables/DataTable';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { Row } from '../../types';
import { month } from '../../utils/format';
import { useColumns } from '../shared/cells';
import { useCtx, useRun } from '../shared/Resource';
import { billTotals } from '../../utils/bills';

export default function Maintenance() {
  const ctx = useCtx('maintenance');
  const { t, v, money, date } = useLang();
  const run = useRun();
  const { columns } = useColumns();
  const [tab, setTab] = useState('bills');
  const [paying, setPaying] = useState<{ bill: Row; step: 1 | 2 | 3 } | null>(null);
  const [receipt, setReceipt] = useState<Row | null>(null);
  const [review, setReview] = useState<{ payment: Row; approve: boolean } | null>(null);
  const [generating, setGenerating] = useState(false);
  const resident = ctx.user.role === 'resident';
  const mine = (r: Row) => !resident || r.flatId === ctx.user.flatId;

  const bills = ctx.db.bills.filter(mine);
  const payments = ctx.db.payments.filter(mine);
  const totals = billTotals(bills);
  const toVerify = payments.filter((p) => p.status === 'submitted').length;

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} money label={t('s.pendingDues')} value={totals.due} />
        <StatCard index={1} money label={t('s.collected')} value={totals.paid} />
        <StatCard index={2} label={t('s.overdueBills')} value={totals.overdue} />
        <StatCard index={3} label={t('s.toVerify')} value={toVerify} />
      </div>
      {!resident && <div className="mb-3 flex justify-end"><Button onClick={() => setGenerating(true)}>{t('bill.generate')}</Button></div>}
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'bills', label: t('tab.bills') }, { id: 'payments', label: t('tab.payments') }]} />

      {tab === 'bills' ? (
        <DataTable key="bills"
          rows={[...bills].sort((a, b) => b.month.localeCompare(a.month))}
          columns={columns(['flatId', 'month', 'amount', 'dueDate', 'status'])}
          filter={{ k: 'status', options: ['pending', 'overdue', 'submitted', 'paid'].map((value) => ({ value, label: v(value) })) }}
          actions={(bill) => resident && (bill.status === 'pending' || bill.status === 'overdue')
            ? <Button small onClick={() => setPaying({ bill, step: 1 })}>{t('a.pay')}</Button>
            : bill.status === 'paid'
              ? <Button small variant="ghost" onClick={() => setReceipt(bill)}><ReceiptText className="size-4" />{t('bill.receipt')}</Button>
              : null}
        />
      ) : (
        <DataTable key="payments"
          rows={payments}
          columns={columns(['flatId', 'amount', 'mode', 'reference', 'date', 'status'])}
          filter={{ k: 'status', options: ['submitted', 'verified', 'rejected'].map((value) => ({ value, label: v(value) })) }}
          actions={(payment) => !resident && payment.status === 'submitted' ? (
            <>
              <Button small variant="secondary" onClick={() => setReview({ payment, approve: true })}>{t('a.verify')}</Button>
              <Button small variant="danger" onClick={() => setReview({ payment, approve: false })}>{t('a.reject')}</Button>
            </>
          ) : null}
        />
      )}

      {paying && (
        <Modal title={t('bill.payTitle')} onClose={() => setPaying(null)}>
          <p className="mb-3 rounded-lg bg-warning/12 p-3 text-sm text-warning">{t('bill.demoNotice')}</p>
          {paying.step < 3 && <p className="mb-3 text-sm font-semibold text-muted">{t('common.step', { n: paying.step, total: 2 })}</p>}
          {paying.step === 1 && (
            <>
              <dl className="space-y-2">
                {[['f.flatId', paying.bill.flatId], ['f.month', date(paying.bill.month)], ['f.dueDate', date(paying.bill.dueDate)], ['f.amount', money(paying.bill.amount)]].map(([k, value]) => (
                  <div key={k} className="flex justify-between"><dt className="text-muted">{t(k)}</dt><dd className="font-bold">{value}</dd></div>
                ))}
              </dl>
              <div className="mt-5 flex justify-end"><Button onClick={() => setPaying({ ...paying, step: 2 })}>{t('common.continue')}</Button></div>
            </>
          )}
          {paying.step === 2 && (
            <FormBuilder submitLabel={t('bill.submit')} onCancel={() => setPaying({ ...paying, step: 1 })}
              fields={[{ k: 'mode', type: 'select', options: ['upi', 'bank', 'cheque', 'cash'].map((value) => ({ value, label: v(value) })) }, { k: 'reference' }]}
              onSubmit={async (values) => {
                if (await run(() => api.submitPayment(paying.bill, values.mode, values.reference), 'done.pay')) setPaying({ ...paying, step: 3 });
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
                {[['f.id', receipt.id], ['f.flatId', receipt.flatId], ['f.month', date(receipt.month)], ['f.amount', money(receipt.amount)], ['f.mode', payment ? v(payment.mode) : '—'], ['f.reference', payment?.reference ?? '—'], ['f.date', date(payment?.date)]].map(([k, value]) => (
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
