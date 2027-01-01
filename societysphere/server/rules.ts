/** Who may see what, and who may do what. Nothing the browser sends is trusted. */
import { accessFor } from '../src/routes/permissions';
import * as logic from '../src/services/logic';
import { COLLECTIONS, getDb } from '../src/services/store';
import type { Collection, Database, Role, Row, User } from '../src/types';
import { day } from '../src/utils/format';
import { isPollFor } from '../src/utils/polls';
import { canSeeComplaint, isAboutUser } from '../src/utils/reminders';
import { checkPassword, hashPassword, strongPassword } from './security';

const no = (): never => { throw new Error('notAllowed'); };
const must = (ok: unknown) => { if (!ok) no(); };
const is = (user: User, ...roles: Role[]) => must(roles.includes(user.role));
const find = (collection: Collection, id: unknown): Row => getDb()[collection].find((r) => r.id === id) ?? (() => { throw new Error('notFound'); })();
const pick = (data: unknown, keys: string[]) =>
  Object.fromEntries(Object.entries((data ?? {}) as Record<string, unknown>).filter(([k, v]) => keys.includes(k) && v !== undefined));
const text = (value: unknown, max = 500) => String(value ?? '').slice(0, max);

const publicUser = ({ password, ...rest }: Row) => rest as Row;

/** The part of the data this person is allowed to receive. */
export function visibleTo(db: Database, user: User): Database {
  const role = user.role;
  const resident = role === 'resident';
  const own = (r: Row) => r.flatId === user.flatId;
  const only = (rows: Row[], ...roles: Role[]) => (roles.includes(role) ? rows : []);
  const out = Object.fromEntries(COLLECTIONS.map((c) => [c, db[c]])) as unknown as Database;

  out.users = db.users
    .filter((u) => role === 'secretary' || u.id === user.id || (u.status === 'active' && u.role !== 'resident'))
    .map(publicUser);
  out.me = out.users.filter((u) => u.id === user.id);
  const money = (rows: Row[]) => (resident ? rows.filter(own) : only(rows, 'secretary', 'treasurer', 'committee'));
  out.bills = money(db.bills);
  out.payments = money(db.payments);
  out.complaints = db.complaints.flatMap((c) => {
    if (canSeeComplaint(c, user) || isAboutUser(c, user)) return [c];
    // The championship only needs to know which flat was complained about.
    return c.category === 'resident' && c.aboutFlat ? [{ id: c.id, category: c.category, aboutFlat: c.aboutFlat, date: c.date, to: '-' } as Row] : [];
  });
  out.visitors = resident ? db.visitors.filter(own) : only(db.visitors, 'secretary', 'committee', 'watchman');
  out.expenses = role === 'secretary' || role === 'treasurer' ? db.expenses : role === 'watchman' ? [] : db.expenses.filter((e) => e.status === 'approved');
  out.notifications = db.notifications.filter((n) => n.to === role && (!n.flatId || !resident || n.flatId === user.flatId));
  out.bookings = resident ? db.bookings.filter(own) : only(db.bookings, 'secretary', 'committee');
  out.polls = role === 'secretary' || role === 'committee' ? db.polls : db.polls.filter((p) => isPollFor(p, user));
  out.parking = only(db.parking, 'secretary', 'treasurer', 'committee', 'watchman');
  out.documents = role === 'watchman' ? [] : db.documents.filter((d) => d.status === 'approved' || role === 'secretary' || d.writtenBy === role);
  return out;
}

/* ---------- Creating, editing and deleting records ---------- */

const FIELDS: Partial<Record<Collection, string[]>> = {
  expenses: ['title', 'category', 'amount', 'date'],
  notices: ['title', 'category', 'date', 'body'],
  bookings: ['facility', 'date', 'slot', 'occasion', 'occasionOther'],
  polls: ['question', 'options', 'closes', 'to'],
  parking: ['parkingSlot', 'flatId', 'vehicleType', 'vehicleNo'],
  documents: ['title', 'category', 'body'],
};
const CREATORS: Partial<Record<Collection, Role[]>> = {
  expenses: ['treasurer'], notices: ['secretary', 'committee'], bookings: ['resident'],
  polls: ['secretary', 'committee'], parking: ['secretary'], documents: ['secretary', 'treasurer', 'committee'],
};

function create(user: User, collection: Collection, data: unknown) {
  must(CREATORS[collection]?.includes(user.role));
  const clean = pick(data, FIELDS[collection]!);
  const fixed: Partial<Record<Collection, object>> = {
    expenses: { status: 'pending' },
    // The writer chooses the date of a notice; today is used when none is given.
    notices: { date: clean.date || day() },
    bookings: { flatId: user.flatId, status: 'pending' },
    polls: { by: user.role, date: day(), votes: {} },
    documents: { date: day(), writtenBy: user.role, status: user.role === 'secretary' ? 'approved' : 'pending' },
  };
  return logic.create(collection, { ...clean, ...fixed[collection] });
}

function update(user: User, collection: Collection, id: string, patch: unknown) {
  const row = find(collection, id);
  const secretary = user.role === 'secretary';
  let allowed: Record<string, unknown> = {};
  if (collection === 'users') {
    must(row.id === user.id);
    allowed = pick(patch, ['name', 'phone', 'photo']);
    // Empty removes the photo. Anything else must be a small picture, never a link to another site.
    if ('photo' in allowed) must(allowed.photo === '' || (typeof allowed.photo === 'string' && allowed.photo.startsWith('data:image/jpeg;base64,') && allowed.photo.length <= 150_000));
  } else if (collection === 'flats') {
    is(user, 'secretary');
    allowed = pick(patch, ['status', 'ownerName', 'ownerPhone', 'area', 'flatType', 'attention']);
  } else if (collection === 'expenses') {
    must(row.status === 'pending');
    if (secretary) {
      allowed = pick(patch, ['status', 'remark']);
      must(['approved', 'rejected'].includes(String(allowed.status)));
    } else {
      is(user, 'treasurer');
      allowed = pick(patch, FIELDS.expenses!);
    }
  } else if (collection === 'notices' || collection === 'parking') {
    must(accessFor(user.role, collection === 'notices' ? 'notices' : 'parking') === 'M');
    allowed = pick(patch, FIELDS[collection]!);
  } else if (collection === 'documents') {
    must(secretary || (row.writtenBy === user.role && row.status !== 'approved'));
    allowed = pick(patch, FIELDS.documents!);
  } else if (collection === 'visitors') {
    is(user, 'watchman');
    allowed = pick(patch, ['status', 'entryAt', 'exitAt']);
    must((row.status === 'approved' && allowed.status === 'inside') || (row.status === 'inside' && allowed.status === 'exited'));
  } else if (collection === 'notifications') {
    must(visibleTo(getDb(), user).notifications.some((n) => n.id === id));
    allowed = { readBy: [...new Set([...row.readBy, user.id])] };
  } else no();
  return logic.update(collection, id, allowed);
}

function remove(user: User, collection: Collection, id: string) {
  const row = find(collection, id);
  if (collection === 'notices' || collection === 'polls' || collection === 'parking') must(accessFor(user.role, collection) === 'M');
  else if (collection === 'documents') must(user.role === 'secretary' || (row.writtenBy === user.role && row.status !== 'approved'));
  else if (collection === 'bookings') must(user.role === 'resident' && row.flatId === user.flatId && row.date >= day());
  else no();
  return logic.remove(collection, id);
}

/* ---------- Workflows ---------- */

const complaint = (user: User, id: unknown) => {
  const row = find('complaints', id);
  must(canSeeComplaint(row, user));
  return row;
};

export const actions: Record<string, (user: User, ...args: any[]) => unknown> = {
  create, update, remove,
  generateBills: (u) => (is(u, 'treasurer'), logic.generateBills()),
  sendPaymentReminder: (u, flatId) => (is(u, 'treasurer'), logic.sendPaymentReminder(flatId)),
  submitPayment: (u, billId, mode, reference, proof, paidOn, note) => {
    const bill = find('bills', billId);
    must(u.role === 'resident' && bill.flatId === u.flatId && ['upi', 'bank', 'cheque'].includes(mode));
    return logic.submitPayment(bill, mode, text(reference, 60), typeof proof === 'string' && proof.startsWith('data:image') ? proof : '', paidOn || day(), text(note));
  },
  reviewPayment: (u, id, approve) => {
    is(u, 'treasurer');
    const payment = find('payments', id);
    must(payment.status === 'submitted');
    return logic.reviewPayment(payment, !!approve);
  },
  raiseComplaint: (u, data) => {
    const clean: Record<string, unknown> = pick(data, ['title', 'description', 'category', 'priority', 'to', 'aboutFlat', 'beforePhoto', 'flatId']);
    const flatId = u.role === 'resident' || (u.role !== 'secretary' && !['committee', 'treasurer'].includes(u.role)) ? u.flatId ?? '' : clean.flatId ?? (data as Row)?.toFlat ?? '';
    if (u.role === 'secretary' && clean.to === 'resident') clean.flatId = (data as Row).flatId;
    return logic.raiseComplaint({ ...clean, flatId: u.role === 'resident' ? u.flatId : clean.to === 'resident' ? (data as Row).flatId : flatId, raisedBy: u.role });
  },
  setComplaintStatus: (u, id, status, patch) => {
    const row = complaint(u, id);
    const handler = accessFor(u.role, 'complaints') === 'M';
    const mine = row.raisedBy === u.role && u.role !== 'resident';
    if (status === 'in_progress' || status === 'resolved') must(!mine && (handler || row.to === u.role) && u.role !== 'resident' && row.status === (status === 'resolved' ? 'in_progress' : 'open'));
    else must(['open', 'closed'].includes(status) && row.status === 'resolved' && (u.role === 'resident' || handler || row.raisedBy === u.role));
    return logic.setComplaintStatus(row, status, pick(patch, ['workNote', 'afterPhoto', 'remark']), u.role);
  },
  addComplaintUpdate: (u, id, note) => (complaint(u, id), logic.addComplaintUpdate(find('complaints', id), text(note, 200), u.role)),
  forwardComplaint: (u, id) => (is(u, 'watchman'), logic.forwardComplaint(complaint(u, id))),
  sendVisitor: (u, data) => (is(u, 'watchman'), logic.sendVisitor(pick(data, ['name', 'phone', 'purpose', 'flatId', 'vehicle', 'photo']))),
  answerVisitor: (u, id, allow) => {
    const row = find('visitors', id);
    must(u.role === 'watchman' || (u.role === 'resident' && row.flatId === u.flatId));
    return logic.answerVisitor(row, !!allow);
  },
  reviewUser: (u, id, approve, remark) => {
    is(u, 'secretary');
    const row = find('users', id);
    must(row.status === 'pending');
    return logic.reviewUser(row, !!approve, text(remark));
  },
  reviewBooking: (u, id, approve, remark) => {
    is(u, 'secretary');
    const row = find('bookings', id);
    must(row.status === 'pending');
    return logic.reviewBooking(row, !!approve, text(remark));
  },
  reviewDocument: (u, id, approve, remark) => (is(u, 'secretary'), logic.reviewDocument(find('documents', id), !!approve, text(remark))),
  vote: (u, pollId, option) => logic.vote(pollId, u, Number(option)),
  remindComplaint: (u, key, title) => {
    const id = String(key).replace(/^about:/, '').split(':')[0];
    const row = find('complaints', id);
    must(canSeeComplaint(row, u) || isAboutUser(row, u));
    logic.remindComplaint(String(key), u, row.title ?? title);
  },
  changePassword: (u, current, next) => {
    if (!checkPassword(String(current), find('users', u.id).password)) throw new Error('wrongPassword');
    if (!strongPassword(next)) throw new Error('password');
    return logic.update('users', u.id, { password: hashPassword(next) });
  },
  resetPassword: (u, id, next) => {
    is(u, 'secretary');
    must(find('users', id).role !== 'secretary');
    if (!strongPassword(next)) throw new Error('password');
    return logic.update('users', id, { password: hashPassword(next) });
  },
};
