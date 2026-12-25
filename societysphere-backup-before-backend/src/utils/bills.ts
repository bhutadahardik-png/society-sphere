import type { Row } from '../types';

export function billTotals(bills: Row[]) {
  const add = (list: Row[]) => list.reduce((a, b) => a + b.amount, 0);
  return {
    paid: add(bills.filter((b) => b.status === 'paid')),
    due: add(bills.filter((b) => b.status !== 'paid')),
    overdue: bills.filter((b) => b.status === 'overdue').length,
  };
}

/** Demo rule: a flat fine for every month's bill that was not paid by its due date. */
export const PENALTY = 100;

export interface FlatDues {
  id: string;
  flatId: string;
  onTime: number;
  late: number;
  due: number;
  penalty: number;
  status: 'delayed' | 'penalty_due' | 'due' | 'on_time';
  remindedOn?: string;
}

/** When the money was handed in; a rejected payment does not count. */
const paidOn = (bill: Row, payments: Row[]) => payments.find((p) => p.billId === bill.id && p.status !== 'rejected')?.date as string | undefined;

export function isLate(bill: Row, payments: Row[], today: string) {
  const paid = paidOn(bill, payments);
  if (paid) return paid > bill.dueDate;
  return bill.status !== 'paid' && bill.dueDate < today;
}

export const penaltyDue = (bill: Row, payments: Row[], today: string) =>
  // A penalty already sent along with the payment is not asked for again while it awaits approval.
  (!bill.penaltyPaid && !(bill.status === 'submitted' && bill.penaltyIncluded) && isLate(bill, payments, today) ? PENALTY : 0);

export function trackDues(bills: Row[], payments: Row[], today: string): FlatDues[] {
  const flats = [...new Set(bills.map((b) => b.flatId as string))];
  const order = ['delayed', 'penalty_due', 'due', 'on_time'];
  return flats
    .map((flatId) => {
      const mine = bills.filter((b) => b.flatId === flatId);
      const unpaid = mine.filter((b) => b.status === 'pending' || b.status === 'overdue');
      const late = mine.filter((b) => isLate(b, payments, today));
      const penalty = mine.reduce((sum, b) => sum + penaltyDue(b, payments, today), 0);
      return {
        id: flatId,
        flatId,
        onTime: mine.filter((b) => !isLate(b, payments, today) && (b.status === 'paid' || b.status === 'submitted')).length,
        late: late.length,
        due: unpaid.reduce((sum, b) => sum + b.amount, 0),
        penalty,
        status: unpaid.some((b) => b.dueDate < today) ? 'delayed' : penalty ? 'penalty_due' : unpaid.length ? 'due' : 'on_time',
        remindedOn: mine.map((b) => b.remindedOn as string | undefined).filter(Boolean).sort().at(-1),
      } as FlatDues;
    })
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.flatId.localeCompare(b.flatId));
}

/** Each month's money, oldest first. total = collected + pending + waiting for approval. */
export function byMonth(bills: Row[], payments: Row[], today: string) {
  return [...new Set(bills.map((b) => b.month as string))].sort().map((month) => {
    const mine = bills.filter((b) => b.month === month);
    const sum = (pick: (b: Row) => number) => mine.reduce((a, b) => a + pick(b), 0);
    const collected = sum((b) => (b.status === 'paid' ? b.amount : 0) + (b.penaltyPaid ? PENALTY : 0));
    const waiting = sum((b) => (b.status === 'submitted' ? b.amount + (b.penaltyIncluded ? PENALTY : 0) : 0));
    const pending = sum((b) => (b.status === 'pending' || b.status === 'overdue' ? b.amount : 0) + penaltyDue(b, payments, today));
    return { month, total: collected + pending + waiting, collected, pending, waiting };
  });
}

/** "B-204" belongs to wing B. */
export const wingOf = (flatId: string) => flatId.split('-')[0];
