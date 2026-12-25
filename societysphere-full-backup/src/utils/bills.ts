import type { Row } from '../types';

export function billTotals(bills: Row[]) {
  const add = (list: Row[]) => list.reduce((a, b) => a + b.amount, 0);
  return {
    paid: add(bills.filter((b) => b.status === 'paid')),
    due: add(bills.filter((b) => b.status !== 'paid')),
    overdue: bills.filter((b) => b.status === 'overdue').length,
  };
}
