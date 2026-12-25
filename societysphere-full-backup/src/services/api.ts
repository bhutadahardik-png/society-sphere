/** Every write goes through these async functions, the same shape a REST client would have. */
import type { Collection, Role, Row, User } from '../types';
import { clock, day, month } from '../utils/format';
import { getDb, setDb } from './store';

const delay = () => new Promise((r) => setTimeout(r, import.meta.env.MODE === 'test' ? 0 : 280));
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;
export const newOtp = () => String(Math.floor(100000 + Math.random() * 900000));

let actor: User | null = null;
export const setActor = (user: User | null) => { actor = user; };

const moduleOf: Partial<Record<Collection, string>> = {
  bills: 'maintenance', payments: 'maintenance', bookings: 'facilities', family: 'residents', expenses: 'finance', invoices: 'finance',
  budgets: 'finance', attendance: 'staff', leaves: 'staff', tasks: 'staff', alerts: 'emergencies', contacts: 'emergencies',
  helpers: 'domestic-help', helpLogs: 'domestic-help', tankers: 'utilities', moves: 'move', chargers: 'ev-charging', charging: 'ev-charging',
};
const PREFIX: Partial<Record<Collection, string>> = {
  complaints: 'CMP', visitors: 'VIS', payments: 'PAY', bookings: 'BKG', residents: 'RES', notices: 'NTC', moves: 'MOV',
};

function record(collection: Collection, verb: string, target: string) {
  if (!actor || collection === 'notifications' || collection === 'activity') return;
  const db = getDb();
  const entry = { id: uid('ACT'), actor: actor.name, role: actor.role, verb, module: moduleOf[collection] ?? collection, target, date: day(), time: clock() };
  setDb({ ...db, activity: [entry, ...db.activity].slice(0, 100) });
}

export function notify(to: Role, key: string, module: string, flatId?: string) {
  const db = getDb();
  setDb({ ...db, notifications: [{ id: uid('NTF'), to, key, module, flatId, date: day(), readBy: [] }, ...db.notifications].slice(0, 100) });
}

export async function create(collection: Collection, data: Record<string, unknown>): Promise<Row> {
  await delay();
  const db = getDb();
  const row = { id: (data.id as string) || uid(PREFIX[collection] ?? collection.slice(0, 3).toUpperCase()), ...data } as Row;
  setDb({ ...db, [collection]: [row, ...db[collection]] });
  record(collection, 'created', row.id);
  return row;
}

export async function update(collection: Collection, id: string, patch: Record<string, unknown>) {
  await delay();
  const db = getDb();
  if (!db[collection].some((r) => r.id === id)) throw new Error('notFound');
  setDb({ ...db, [collection]: db[collection].map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  record(collection, 'updated', id);
}

export async function remove(collection: Collection, id: string) {
  await delay();
  const db = getDb();
  setDb({ ...db, [collection]: db[collection].filter((r) => r.id !== id) });
  record(collection, 'deleted', id);
}

/* ---------- Connected workflows ---------- */

export async function generateBills(period = month()) {
  const db = getDb();
  const existing = new Set(db.bills.filter((b) => b.month === period).map((b) => b.flatId));
  const fresh = db.flats
    .filter((f) => f.status === 'occupied' && !existing.has(f.id))
    .map((f) => ({ id: `BILL-${period}-${f.id}`, flatId: f.id, month: period, amount: f.flatType === '2BHK' ? 3200 : 2400, dueDate: `${period}-25`, status: 'pending' }));
  await delay();
  setDb({ ...getDb(), bills: [...fresh, ...getDb().bills] });
  if (fresh.length) { notify('resident', 'billReady', 'maintenance'); record('bills', 'created', period); }
  return fresh.length;
}

export async function submitPayment(bill: Row, mode: string, reference: string) {
  const current = getDb().bills.find((b) => b.id === bill.id);
  if (!current || (current.status !== 'pending' && current.status !== 'overdue')) throw new Error('alreadySubmitted');
  await create('payments', { billId: bill.id, flatId: bill.flatId, amount: bill.amount, mode, reference, date: day(), status: 'submitted' });
  await update('bills', bill.id, { status: 'submitted' });
  notify('accountant', 'paymentSubmitted', 'maintenance');
}

export async function reviewPayment(payment: Row, approve: boolean) {
  await update('payments', payment.id, { status: approve ? 'verified' : 'rejected' });
  const bill = getDb().bills.find((b) => b.id === payment.billId);
  if (bill) await update('bills', bill.id, { status: approve ? 'paid' : bill.dueDate < day() ? 'overdue' : 'pending' });
  notify('resident', approve ? 'paymentVerified' : 'paymentRejected', 'maintenance', payment.flatId);
}

export async function setComplaintStatus(row: Row, status: string, patch: Record<string, unknown> = {}) {
  const history = [...(row.history ?? [{ status: 'open', date: row.date }]), { status, date: day() }];
  await update('complaints', row.id, { ...patch, status, history });
  notify('resident', 'complaintUpdated', 'complaints', row.flatId);
  if (status === 'assigned') notify('staff', 'taskAssigned', 'complaints');
}

export function hasBookingClash(facility: string, date: string, slot: string) {
  return getDb().bookings.some((b) => b.facility === facility && b.date === date && b.slot === slot && (b.status === 'pending' || b.status === 'approved'));
}

export async function reviewMove(row: Row, approve: boolean) {
  await update('moves', row.id, { status: approve ? 'approved' : 'rejected' });
  notify('resident', approve ? 'requestApproved' : 'requestRejected', 'move', row.flatId);
  if (!approve) return;
  const movingIn = row.direction === 'move_in';
  await update('flats', row.flatId, { status: movingIn ? 'occupied' : 'vacant', ownerName: movingIn ? row.name : '' });
  if (movingIn) {
    await create('residents', { name: row.name, flatId: row.flatId, residentType: row.residentType, phone: '', email: '', moveInDate: row.date });
  } else {
    const db = getDb();
    setDb({ ...db, residents: db.residents.filter((r) => !(r.flatId === row.flatId && r.name === row.name)) });
  }
}

export async function reviewUser(row: Row, approve: boolean) {
  await update('users', row.id, { status: approve ? 'active' : 'inactive' });
  if (approve && row.role === 'resident' && !getDb().residents.some((r) => r.email === row.email)) {
    await create('residents', { name: row.name, flatId: row.flatId, residentType: row.residentType ?? 'owner', phone: row.phone, email: row.email, moveInDate: day() });
    if (row.flatId && getDb().flats.some((f) => f.id === row.flatId)) await update('flats', row.flatId, { status: 'occupied', ownerName: row.name });
  }
}
