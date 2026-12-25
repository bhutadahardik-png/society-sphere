import type { Row } from '../types';

/** Priority: attention, then unpaid dues, then occupancy. */
export function flatState(flat: Row, bills: Row[]) {
  if (flat.attention) return 'attention';
  if (flat.status === 'vacant') return 'vacant';
  return bills.some((b) => b.flatId === flat.id && (b.status === 'pending' || b.status === 'overdue')) ? 'duesPending' : 'occupied';
}
