/** Every write goes through these async functions, the same shape a REST client would have. */
import { canSeeComplaint, isCcSecretary } from '../utils/reminders';
import { penaltyDue } from '../utils/bills';
import { isPollFor, voterKey } from '../utils/polls';
import { roles } from '../routes/permissions';
import type { Collection, Role, Row, User } from '../types';
import { clock, day, month } from '../utils/format';
import { getDb, setDb } from './store';

const delay = () => new Promise((r) => setTimeout(r, import.meta.env.MODE === 'test' ? 0 : 280));
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;
export const newOtp = () => String(Math.floor(100000 + Math.random() * 900000));

const PREFIX: Partial<Record<Collection, string>> = {
  complaints: 'CMP', visitors: 'VIS', payments: 'PAY', residents: 'RES', notices: 'NTC', bookings: 'BKG', polls: 'POL', parking: 'PRK', documents: 'DOC',
};

export function notify(to: Role, key: string, module: string, flatId?: string, title?: Row['title'], remark?: string) {
  const db = getDb();
  setDb({ ...db, notifications: [{ id: uid('NTF'), to, key, module, flatId, title, remark, date: day(), readBy: [] }, ...db.notifications].slice(0, 100) });
}

/** Rules that stop two records from claiming the same thing. */
function check(collection: Collection, row: Row) {
  const others = getDb()[collection].filter((r) => r.id !== row.id);
  if (collection === 'bookings' && row.status !== 'rejected') {
    if (row.date < day()) throw new Error('pastDate');
    if (others.some((r) => r.status !== 'rejected' && r.facility === row.facility && r.date === row.date && r.slot === row.slot)) throw new Error('slotTaken');
  }
  if (collection === 'parking') {
    const same = (k: string) => others.some((r) => String(r[k]).replace(/\s/g, '').toUpperCase() === String(row[k]).replace(/\s/g, '').toUpperCase());
    if (same('parkingSlot')) throw new Error('parkingTaken');
    if (same('vehicleNo')) throw new Error('vehicleTaken');
  }
}

/** One "still not resolved" notification per complaint and reader, moved to the top each time. */
export function remindComplaint(key: string, user: Pick<User, 'role' | 'flatId'>, title?: Row['title']) {
  const db = getDb();
  const flatId = user.role === 'resident' ? user.flatId : undefined;
  const id = `NTF-${key}-${flatId ?? user.role}`;
  const row = { id, to: user.role, key: 'complaintPending', module: 'complaints', flatId, title, date: day(), readBy: [] };
  setDb({ ...db, notifications: [row, ...db.notifications.filter((n) => n.id !== id)].slice(0, 100) });
}

export async function create(collection: Collection, data: Record<string, unknown>): Promise<Row> {
  await delay();
  const db = getDb();
  const row = { id: (data.id as string) || uid(PREFIX[collection] ?? collection.slice(0, 3).toUpperCase()), ...data } as Row;
  check(collection, row);
  if (collection === 'documents' && row.status === 'approved') row.releasedOn = day();
  setDb({ ...db, [collection]: [row, ...db[collection]] });
  if (collection === 'bookings') notify('secretary', 'newBooking', 'bookings');
  if (collection === 'polls') {
    for (const role of roles) if (role !== row.by && (!row.to || row.to === role)) notify(role, 'newPoll', 'polls', undefined, row.question);
    if (getDb().flats.some((f) => f.id === row.to)) notify('resident', 'newPoll', 'polls', row.to, row.question);
  }
  if (collection === 'documents') {
    if (row.status === 'approved') announceDocument(row);
    else notify('secretary', 'documentSubmitted', 'documents', undefined, row.title);
  }
  if (collection === 'notices') for (const role of roles) notify(role, 'newNotice', 'notices', undefined, row.title);
  return row;
}

export async function update(collection: Collection, id: string, patch: Record<string, unknown>) {
  await delay();
  const db = getDb();
  if (!db[collection].some((r) => r.id === id)) throw new Error('notFound');
  // A status change alone (approve, reject) claims nothing new.
  if (collection === 'parking') check(collection, { ...db[collection].find((r) => r.id === id)!, ...patch });
  // A rejected document that is corrected goes to the secretary again.
  const resubmitted = collection === 'documents' && !patch.status && db.documents.find((r) => r.id === id)?.status === 'rejected';
  if (resubmitted) patch = { ...patch, status: 'pending', remark: '' };
  setDb({ ...db, [collection]: db[collection].map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  if (resubmitted) notify('secretary', 'documentSubmitted', 'documents');
}

export async function remove(collection: Collection, id: string) {
  await delay();
  const db = getDb();
  setDb({ ...db, [collection]: db[collection].filter((r) => r.id !== id) });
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
  if (fresh.length) { notify('resident', 'billReady', 'maintenance'); }
  return fresh.length;
}

/** Demo only: gives one flat an unpaid bill, so the payment process can be tried again. */
export async function addDemoBill(flatId: string) {
  const { bills, flats } = getDb();
  const flat = flats.find((f) => f.id === flatId);
  if (!flat) throw new Error('notFound');
  // The first month from now that this flat has no bill for.
  let offset = 0;
  while (bills.some((b) => b.flatId === flatId && b.month === month(offset))) offset++;
  const period = month(offset);
  await create('bills', { id: `BILL-${period}-${flatId}`, flatId, month: period, amount: flat.flatType === '2BHK' ? 3200 : 2400, dueDate: `${period}-25`, status: 'pending' });
}

/** The treasurer nudges a flat that still owes maintenance or a penalty. */
export async function sendPaymentReminder(flatId: string) {
  const { bills, payments } = getDb();
  const owing = bills.filter((b) => b.flatId === flatId && (b.status === 'pending' || b.status === 'overdue' || penaltyDue(b, payments, day())));
  if (!owing.length) throw new Error('notFound');
  const ids = new Set(owing.map((b) => b.id));
  await delay();
  setDb({ ...getDb(), bills: getDb().bills.map((b) => (ids.has(b.id) ? { ...b, remindedOn: day(), remindedAt: Date.now() } : b)) });
  notify('resident', 'paymentReminder', 'maintenance', flatId);
}

export async function submitPayment(bill: Row, mode: string, reference: string, proof = '', paidOn = day(), note = '') {
  if (paidOn > day()) throw new Error('futureDate');
  const current = getDb().bills.find((b) => b.id === bill.id);
  if (!current || (current.status !== 'pending' && current.status !== 'overdue')) throw new Error('alreadySubmitted');
  // A late bill is paid together with its penalty.
  const penalty = penaltyDue(current, getDb().payments, day());
  await create('payments', { billId: bill.id, flatId: bill.flatId, amount: bill.amount + penalty, mode, reference, proof, paidOn, note, date: day(), status: 'submitted' });
  await update('bills', bill.id, { status: 'submitted', penaltyIncluded: penalty > 0 });
  notify('treasurer', 'paymentSubmitted', 'maintenance');
}

export async function reviewPayment(payment: Row, approve: boolean) {
  await update('payments', payment.id, { status: approve ? 'verified' : 'rejected' });
  const bill = getDb().bills.find((b) => b.id === payment.billId);
  if (bill) {
    await update('bills', bill.id, {
      status: approve ? 'paid' : bill.dueDate < day() ? 'overdue' : 'pending',
      penaltyIncluded: approve && bill.penaltyIncluded,
      ...(approve && bill.penaltyIncluded && { penaltyPaid: true }),
    });
  }
  notify('resident', approve ? 'paymentVerified' : 'paymentRejected', 'maintenance', payment.flatId);
}

/** Tells everyone who is allowed to see a complaint, except the person who just acted. */
function tellComplaint(row: Row, key: string, by?: Role) {
  for (const role of roles) {
    if (role === by) continue;
    if (role === 'resident') {
      // Never without a flat: that would reach every resident.
      if (row.flatId) notify(role, key, 'complaints', row.flatId, row.title);
    } else if (canSeeComplaint(row, { role })) notify(role, key, 'complaints', undefined, row.title);
  }
}

const step = (status: string, by?: unknown, note?: unknown) => ({ status, date: day(), time: clock(), by, note });
const historyOf = (row: Row) => row.history ?? [{ status: 'open', date: row.date }];

export async function setComplaintStatus(row: Row, status: string, patch: Record<string, unknown> = {}, by?: Role) {
  await update('complaints', row.id, { ...patch, status, history: [...historyOf(row), step(status, by, patch.workNote || patch.remark)] });
  tellComplaint(row, 'complaintUpdated', by);
}

/** A progress note that does not change the status. */
export async function addComplaintUpdate(row: Row, note: string, by: Role) {
  const current = getDb().complaints.find((c) => c.id === row.id);
  if (!current || current.status === 'closed') throw new Error('notFound');
  await update('complaints', row.id, { history: [...historyOf(current), { ...step(current.status, by, note), kind: 'update' }] });
  tellComplaint(current, 'complaintUpdated', by);
}

/** Who is told the moment a complaint is sent. */
export function complaintRecipients(row: Row) {
  return {
    // The person it is addressed to, plus a copy to the secretary for a resident's complaint.
    roles: [...new Set([row.to ?? 'secretary', ...(isCcSecretary(row) ? ['secretary'] : [])])] as Role[],
    aboutRole: ['watchman', 'secretary', 'committee', 'treasurer'].includes(row.category) && row.category !== row.raisedBy ? (row.category as Role) : null,
    aboutFlat: row.category === 'resident' && row.aboutFlat ? String(row.aboutFlat) : null,
  };
}

/** A complaint is addressed to the committee, watchman or secretary. */
export async function raiseComplaint(data: Record<string, unknown>) {
  // A complaint about a role is never sent to that same role.
  const to = data.to !== 'resident' && data.to && data.to === data.category ? (data.to === 'committee' ? 'secretary' : 'committee') : data.to;
  const row = await create('complaints', { ...data, to, status: 'open', date: day(), history: [step('open', data.raisedBy)] });
  const told = complaintRecipients(row);
  for (const role of told.roles) notify(role, role === 'watchman' ? 'watchmanComplaint' : 'newComplaint', 'complaints', role === 'resident' ? row.flatId : undefined, row.title);
  if (told.aboutRole) notify(told.aboutRole, 'complaintAboutYou', 'complaints', undefined, row.title);
  if (told.aboutFlat) notify('resident', 'complaintAboutYou', 'complaints', told.aboutFlat, row.title);
  return row;
}

/** The watchman passes a member's complaint on to the secretary. */
export async function forwardComplaint(row: Row) {
  const current = getDb().complaints.find((c) => c.id === row.id);
  if (current?.to !== 'watchman' || ['resolved', 'closed'].includes(current.status)) throw new Error('notFound');
  await update('complaints', row.id, { to: 'secretary', forwardedBy: 'watchman', forwardedOn: day() });
  notify('secretary', 'complaintForwarded', 'complaints', undefined, current.title);
  if (current.flatId) notify('resident', 'complaintUpdated', 'complaints', current.flatId, current.title);
}

/* ---------- Documents ---------- */

/** A released document is announced to everyone who reads it. */
function announceDocument(row: Row, remark?: string) {
  for (const role of ['resident', 'treasurer', 'committee'] as const) notify(role, 'newDocument', 'documents', undefined, row.title, remark);
}

export async function reviewDocument(row: Row, approve: boolean, remark = '') {
  if (getDb().documents.find((d) => d.id === row.id)?.status !== 'pending') throw new Error('notFound');
  await update('documents', row.id, approve ? { status: 'approved', releasedOn: day(), remark } : { status: 'rejected', remark });
  if (approve) announceDocument(row, remark);
  else notify(row.writtenBy, 'documentRejected', 'documents', undefined, row.title, remark);
}

/* ---------- Bookings and polls ---------- */

export async function reviewBooking(row: Row, approve: boolean, remark = '') {
  await update('bookings', row.id, { status: approve ? 'approved' : 'rejected', remark });
  notify('resident', approve ? 'bookingApproved' : 'bookingRejected', 'bookings', row.flatId, undefined, remark);
}

export async function vote(pollId: string, voter: Pick<User, 'role' | 'flatId'>, option: number) {
  const poll = getDb().polls.find((p) => p.id === pollId);
  const key = voterKey(voter);
  if (!poll || !key || !isPollFor(poll, voter) || !poll.options[option]) throw new Error('notFound');
  if (poll.closes < day()) throw new Error('pollClosed');
  if (poll.votes[key] !== undefined) throw new Error('alreadyVoted');
  await update('polls', pollId, { votes: { ...poll.votes, [key]: option } });
}

/* ---------- Gate: watchman asks, the flat member answers ---------- */

export async function sendVisitor(data: Record<string, unknown>) {
  const row = await create('visitors', { ...data, date: day(), time: clock(), status: 'waiting' });
  notify('resident', 'visitorWaiting', 'visitors', row.flatId);
  return row;
}

export async function answerVisitor(row: Row, allow: boolean) {
  if (getDb().visitors.find((v) => v.id === row.id)?.status !== 'waiting') throw new Error('alreadyAnswered');
  await update('visitors', row.id, { status: allow ? 'approved' : 'rejected', answeredAt: Date.now() });
  notify('watchman', allow ? 'visitorAllowed' : 'visitorDenied', 'visitors');
}

export async function reviewUser(row: Row, approve: boolean, remark = '') {
  await update('users', row.id, { status: approve ? 'active' : 'inactive', remark });
  if (approve && row.role === 'resident' && !getDb().residents.some((r) => r.email === row.email)) {
    await create('residents', { name: row.name, flatId: row.flatId, residentType: row.residentType ?? 'owner', phone: row.phone, email: row.email, moveInDate: day() });
    if (row.flatId && getDb().flats.some((f) => f.id === row.flatId)) await update('flats', row.flatId, { status: 'occupied', ownerName: row.name, ownerPhone: row.phone });
  }
}
