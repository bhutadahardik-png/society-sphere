import { chunks } from '../src/utils/speech';
import { login, register } from '../src/services/auth';
import { rankFlats, SEASON_START } from '../src/utils/championship';
import { canSeeComplaint, isAboutUser } from '../src/utils/reminders';
import { schemaFor } from '../src/components/forms/FormBuilder';
import { detectTopic, reply } from '../src/utils/assistant';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../src/i18n/locales/en/translation.json';
import hi from '../src/i18n/locales/hi/translation.json';
import mr from '../src/i18n/locales/mr/translation.json';
import { createSeed } from '../src/mock-data/seed';
import { PENALTY, trackDues } from '../src/utils/bills';
import { day } from '../src/utils/format';
import { deniedToShow, reminders } from '../src/utils/reminders';
import { navigation } from '../src/routes/navigation';
import { accessFor, matrix, roles } from '../src/routes/permissions';
import * as api from '../src/services/api';
import { getDb, resetDb } from '../src/services/store';
import { billTotals } from '../src/utils/bills';
import { flatState } from '../src/utils/flats';
import { registerSchema } from '../src/utils/validation';

const flatten = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`]));

describe('translations', () => {
  it('has the same keys in all three languages', () => {
    expect(flatten(hi)).toEqual(flatten(en));
    expect(flatten(mr)).toEqual(flatten(en));
  });
  it('has every key that the source code asks for', () => {
    const files = import.meta.glob('../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const keys = new Set(flatten(en));
    const used = Object.values(files).flatMap((code) => [...code.matchAll(/(?:\bt\(|errors\.|label: )['"`]?((?:[a-z]+)\.[A-Za-z0-9_-]+)['"`]/g)].map((m) => m[1]));
    expect(used.filter((k) => /^(common|auth|f|v|nav|s|a|bill|visitor|flat|parking|poll|chart|report|settings|notify|dash|error|facility|complaint|onboard)\./.test(k) && !keys.has(k))).toEqual([]);
    for (const m of Object.keys(matrix)) expect(keys.has(`nav.${m}`), m).toBe(true);
  });
});

describe('permissions', () => {
  it('only shows sidebar items the role may open', () => {
    for (const role of roles) {
      for (const item of navigation[role]) expect(accessFor(role, item), `${role}:${item}`).toBeDefined();
    }
  });
  it('gives the gate to the watchman and money to the treasurer', () => {
    expect(accessFor('watchman', 'visitors')).toBe('M');
    expect(accessFor('watchman', 'maintenance')).toBeUndefined();
    expect(accessFor('treasurer', 'maintenance')).toBe('M');
    expect(accessFor('secretary', 'maintenance')).toBe('V');
  });
});

describe('workflows', () => {
  beforeEach(() => resetDb());

  it('moves a bill from pending to paid through demo payment and verification', async () => {
    const bill = getDb().bills.find((b) => b.status === 'pending')!;
    await api.submitPayment(bill, 'upi', 'T1');
    expect(getDb().bills.find((b) => b.id === bill.id)!.status).toBe('submitted');
    await expect(api.submitPayment(bill, 'upi', 'T2')).rejects.toThrow('alreadySubmitted');
    const payment = getDb().payments.find((p) => p.reference === 'T1')!;
    await api.reviewPayment(payment, true);
    expect(getDb().bills.find((b) => b.id === bill.id)!.status).toBe('paid');
  });

  it('does not create duplicate bills', async () => {
    expect(await api.generateBills()).toBe(0);
  });

  it('sends a guest to the flat and accepts only one answer', async () => {
    const visitor = await api.sendVisitor({ name: 'Guest', phone: '9999999999', flatId: 'A-101', purpose: 'guest' });
    expect(getDb().notifications[0]).toMatchObject({ to: 'resident', key: 'visitorWaiting', flatId: 'A-101' });
    await api.answerVisitor(visitor, true);
    expect(getDb().visitors.find((v) => v.id === visitor.id)!.status).toBe('approved');
    await expect(api.answerVisitor(visitor, false)).rejects.toThrow('alreadyAnswered');
  });

  it('lets the watchman pass a complaint to the secretary once', async () => {
    const row = await api.raiseComplaint({ to: 'watchman', title: 'Lift', flatId: 'A-101' });
    await api.forwardComplaint(row);
    expect(getDb().complaints.find((c) => c.id === row.id)).toMatchObject({ to: 'secretary', forwardedBy: 'watchman' });
    expect(getDb().notifications.some((n) => n.to === 'secretary' && n.key === 'complaintForwarded')).toBe(true);
    await expect(api.forwardComplaint(row)).rejects.toThrow();
  });

  it('reminds until a notice is seen and pending work is done', () => {
    const db = createSeed();
    const secretary = db.users.find((u) => u.role === 'secretary') as never;
    const all = reminders(db, secretary, []);
    expect(all.some((r) => r.module === 'notices')).toBe(true);
    const left = reminders(db, secretary, all.map((r) => r.key));
    expect(left.length).toBeGreaterThan(0);
    expect(left.every((r) => !!r.every)).toBe(true);
  });

  it('clears denied visitors from the gate list after ten', () => {
    const denied = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `V${i}`, status: 'rejected', date: 'd', answeredAt: i }));
    expect(deniedToShow(denied(10), 'd')).toHaveLength(10);
    expect(deniedToShow(denied(11), 'd').map((v) => v.id)).toEqual(['V10']);
    expect(deniedToShow([], 'd')).toHaveLength(0);
  });

  it('delivers a complaint to the treasurer', async () => {
    await api.raiseComplaint({ to: 'treasurer', title: 'Bill', flatId: 'A-101' });
    expect(getDb().notifications[0]).toMatchObject({ to: 'treasurer', key: 'newComplaint' });
  });

  it('records each complaint step and update with who did it', async () => {
    const row = await api.raiseComplaint({ to: 'watchman', title: 'Tap', flatId: 'A-101', raisedBy: 'resident' });
    await api.setComplaintStatus(row, 'in_progress', {}, 'watchman');
    await api.addComplaintUpdate(row, 'Plumber called', 'watchman');
    const saved = getDb().complaints.find((c) => c.id === row.id)!;
    expect(saved.status).toBe('in_progress');
    expect(saved.history.map((h: { by: string }) => h.by)).toEqual(['resident', 'watchman', 'watchman']);
    expect(saved.history[2]).toMatchObject({ note: 'Plumber called', kind: 'update' });
  });

  it('tracks late flats and penalties, and reminds them', async () => {
    const rows = trackDues(getDb().bills, getDb().payments, day());
    const late = rows.find((r) => r.status === 'delayed')!;
    expect(late.penalty).toBeGreaterThanOrEqual(PENALTY);
    await api.sendPaymentReminder(late.flatId);
    expect(getDb().notifications[0]).toMatchObject({ to: 'resident', key: 'paymentReminder', flatId: late.flatId });
    for (const bill of getDb().bills.filter((b) => b.flatId === late.flatId && ['pending', 'overdue'].includes(b.status))) {
      await api.submitPayment(bill, 'upi', 'T9', 'data:image/jpeg;base64,x');
      await api.reviewPayment(getDb().payments.find((pay) => pay.billId === bill.id)!, true);
    }
    expect(trackDues(getDb().bills, getDb().payments, day()).find((r) => r.flatId === late.flatId)).toMatchObject({ due: 0, penalty: 0 });
  });

  it('routes a complaint to the watchman', async () => {
    await api.raiseComplaint({ to: 'watchman', title: 'Gate', flatId: 'A-101' });
    expect(getDb().notifications[0]).toMatchObject({ to: 'watchman', key: 'watchmanComplaint' });
    expect(getDb().notifications[1]?.key).not.toBe('newComplaint');
  });

  it('calculates totals and flat colours', () => {
    const bills = [{ id: '1', flatId: 'A-101', status: 'paid', amount: 100 }, { id: '2', flatId: 'A-101', status: 'overdue', amount: 50 }];
    expect(billTotals(bills)).toEqual({ paid: 100, due: 50, overdue: 1 });
    expect(flatState({ id: 'A-101', status: 'occupied' }, bills)).toBe('duesPending');
    expect(flatState({ id: 'A-101', status: 'occupied', attention: true }, bills)).toBe('attention');
  });

  it('creates 96 flats', () => expect(createSeed().flats).toHaveLength(96));
});

describe('assistant', () => {
  const tools = { t: (k: string) => k, money: String, v: (c?: string) => c ?? '', tx: (x: any) => String(x?.en ?? x) };
  const user = (role: string, flatId?: string) => ({ role, flatId, name: 'Test', id: 'x' }) as any;
  it('understands questions in three languages', () => {
    expect(detectTopic('what is my bill')).toBe('dues');
    expect(detectTopic('शिकायत कैसे करें')).toBe('howComplaint');
    expect(detectTopic('आजचा खर्च किती')).toBe('expenses');
    expect(detectTopic('this is something else')).toBe('unknown');
  });
  it('does not tell the watchman about money', () => {
    expect(reply('dues', user('watchman'), createSeed(), tools).text).toBe('assistant.noAccess');
    expect(reply('dues', user('resident', 'A-101'), createSeed(), tools).module).toBe('maintenance');
  });
});

describe('read aloud', () => {
  it('splits long text without losing words', () => {
    const text = 'यह एक लंबा वाक्य है। '.repeat(40).trim();
    const parts = chunks(text);
    expect(parts.every((p) => p.length <= 180)).toBe(true);
    expect(parts.join(' ')).toBe(text);
  });
});

describe('registration form', () => {
  const good = { name: 'Test User', email: 'test@example.com', phone: '9876543210', password: 'Secret123', confirm: 'Secret123', role: 'resident', society: 'gvr2026', wing: 'A', flat: '302', residentType: 'owner', terms: true };
  it('accepts valid data', () => expect(registerSchema.safeParse(good).success).toBe(true));
  it('rejects a wrong flat and a mismatched password', () => {
    const result = registerSchema.safeParse({ ...good, flat: '999', confirm: 'x' });
    expect(result.error?.issues.map((i) => i.message)).toEqual(expect.arrayContaining(['errors.flat', 'errors.mismatch']));
  });
});

describe('complaints about a person', () => {
  it('never sends a complaint about a role to that role', async () => {
    const row = await api.raiseComplaint({ to: 'secretary', category: 'secretary', title: 'Delay', flatId: 'A-101' });
    expect(row.to).toBe('committee');
  });

  it('asks for the flat only when the complaint is about a resident', () => {
    const schema = schemaFor([{ k: 'category' }, { k: 'aboutFlat', showIf: { k: 'category', value: 'resident' } }]);
    expect(schema.safeParse({ category: 'resident', aboutFlat: '' }).success).toBe(false);
    expect(schema.safeParse({ category: 'lift', aboutFlat: '' }).success).toBe(true);
  });
});

describe('complaints about me', () => {
  it('tells the reported flat at once and lists it only for them', async () => {
    const row = await api.raiseComplaint({ category: 'resident', aboutFlat: 'A-101', title: 'Noise', flatId: 'A-102', raisedBy: 'resident', to: 'secretary' });
    expect(getDb().notifications.some((n) => n.key === 'complaintAboutYou' && n.flatId === 'A-101')).toBe(true);
    expect(isAboutUser(row, { role: 'resident', flatId: 'A-101' })).toBe(true);
    expect(isAboutUser(row, { role: 'resident', flatId: 'A-102' })).toBe(false);
  });
});

describe('complaint privacy', () => {
  it('shows a watchman complaint to the secretary only after it is passed on', async () => {
    const row = await api.raiseComplaint({ to: 'watchman', title: 'Gate', flatId: '', raisedBy: 'treasurer' });
    expect(canSeeComplaint(row, { role: 'secretary' })).toBe(false);
    expect(canSeeComplaint(row, { role: 'watchman' })).toBe(true);
    expect(canSeeComplaint(row, { role: 'treasurer' })).toBe(true);
    await api.forwardComplaint(row);
    expect(canSeeComplaint(getDb().complaints.find((c) => c.id === row.id)!, { role: 'secretary' })).toBe(true);
  });
});

describe('secretary copy', () => {
  it('copies the secretary on a resident complaint to someone else', async () => {
    const row = await api.raiseComplaint({ to: 'treasurer', title: 'Receipt', flatId: 'A-101', raisedBy: 'resident' });
    expect(api.complaintRecipients(row).roles).toEqual(['treasurer', 'secretary']);
    expect(canSeeComplaint(row, { role: 'secretary' })).toBe(true);
    expect(canSeeComplaint(row, { role: 'watchman' })).toBe(false);
  });
});

describe('championship', () => {
  it('ranks flats by the complaints about them only', () => {
    const flats = ['A-101', 'A-102'].map((id) => ({ id, status: 'occupied', ownerName: id }));
    const rows = rankFlats(flats, [
      { id: '1', category: 'resident', aboutFlat: 'A-101', date: SEASON_START },
      { id: '2', category: 'lift', flatId: 'A-102', date: SEASON_START },
    ]);
    expect(rows.map((r) => [r.flatId, r.rank])).toEqual([['A-102', 1], ['A-101', 2]]);
  });
});

describe('new member approval', () => {
  it('lets a new member log in only after the secretary approves', async () => {
    const store = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    vi.stubGlobal('localStorage', store);
    vi.stubGlobal('sessionStorage', store);
    const find = () => getDb().users.find((u) => u.email === 'new@example.com')!;
    await register({ name: 'New Member', email: 'new@example.com', phone: '9876500000', password: 'Secret123', role: 'resident', flatId: 'B-101' });
    await expect(login('new@example.com', 'Secret123', false)).rejects.toThrow('pendingAccount');
    await api.reviewUser(find(), true);
    expect((await login('new@example.com', 'Secret123', false)).role).toBe('resident');
  });
});

describe('secretary to resident', () => {
  it('delivers the complaint to that flat only', async () => {
    const row = await api.raiseComplaint({ to: 'resident', category: 'resident', aboutFlat: 'A-102', title: 'Parking', flatId: 'A-102', raisedBy: 'secretary' });
    expect(row.to).toBe('resident');
    expect(canSeeComplaint(row, { role: 'resident', flatId: 'A-102' })).toBe(true);
    expect(canSeeComplaint(row, { role: 'resident', flatId: 'A-101' })).toBe(false);
    expect(getDb().notifications.some((n) => n.to === 'resident' && n.flatId === 'A-102')).toBe(true);
  });
});

describe('bookings, parking and polls', () => {
  beforeEach(() => resetDb());

  it('does not book the same place and time twice', async () => {
    const data = { facility: 'hall', date: day(20), slot: 'morning', flatId: 'A-101', status: 'pending' };
    await api.create('bookings', data);
    await expect(api.create('bookings', { ...data, flatId: 'A-102' })).rejects.toThrow('slotTaken');
    await expect(api.create('bookings', { ...data, date: day(-1) })).rejects.toThrow('pastDate');
  });

  it('gives a parking slot and a vehicle to one record only', async () => {
    await expect(api.create('parking', { parkingSlot: 'p-01', vehicleNo: 'MH01AA0001', flatId: 'A-103' })).rejects.toThrow('parkingTaken');
    await expect(api.create('parking', { parkingSlot: 'P-09', vehicleNo: 'mh12 ab 1234', flatId: 'A-103' })).rejects.toThrow('vehicleTaken');
  });

  it('lets each flat vote once', async () => {
    const poll = getDb().polls[0];
    const flat = { role: 'resident', flatId: 'A-101' } as const;
    await api.vote(poll.id, flat, 0);
    await expect(api.vote(poll.id, flat, 1)).rejects.toThrow('alreadyVoted');
  });

  it('sends a poll only to the chosen person, or to everyone when none is chosen', async () => {
    const base = { question: 'Q', options: ['a', 'b'], closes: day(2), by: 'committee', votes: {} };
    const told = () => getDb().notifications.filter((n) => n.key === 'newPoll').map((n) => n.flatId ?? n.to).sort();
    const one = await api.create('polls', { ...base, to: 'A-102' });
    expect(told()).toEqual(['A-102']);
    await expect(api.vote(one.id, { role: 'resident', flatId: 'A-101' }, 0)).rejects.toThrow('notFound');
    await expect(api.vote(one.id, { role: 'treasurer' }, 0)).rejects.toThrow('notFound');
    await api.vote(one.id, { role: 'resident', flatId: 'A-102' }, 0);
    resetDb();
    await api.create('polls', { ...base, to: '' });
    expect(told()).toEqual(['resident', 'secretary', 'treasurer', 'watchman']);
  });
});

describe('document approval', () => {
  beforeEach(() => resetDb());

  it('releases a committee document only after the secretary approves it', async () => {
    const resident = getDb().users.find((u) => u.role === 'resident' && u.status === 'active') as never;
    const told = () => getDb().notifications.filter((n) => n.key === 'newDocument').map((n) => n.to).sort();
    const popped = () => reminders(getDb(), resident, []).some((r) => r.module === 'documents');
    const row = await api.create('documents', { title: 'Lift rules', writtenBy: 'committee', status: 'pending' });
    expect(told()).toEqual([]);
    expect(popped()).toBe(false);
    await api.reviewDocument(row, true);
    expect(told()).toEqual(['committee', 'resident', 'treasurer']);
    expect(popped()).toBe(true);
    expect(reminders(getDb(), resident, [`doc:${row.id}`]).some((r) => r.module === 'documents')).toBe(false);
  });
});

describe('booking purpose and remark', () => {
  beforeEach(() => resetDb());

  it('asks for the purpose in words only when Other is chosen', () => {
    const schema = schemaFor([{ k: 'occasion', type: 'select' }, { k: 'occasionOther', showIf: { k: 'occasion', value: 'other' } }]);
    expect(schema.safeParse({ occasion: 'wedding', occasionOther: '' }).success).toBe(true);
    expect(schema.safeParse({ occasion: 'other', occasionOther: '   ' }).success).toBe(false);
    expect(schema.safeParse({ occasion: 'other', occasionOther: 'Yoga class' }).success).toBe(true);
  });

  it('keeps the secretary remark and shows it to the resident', async () => {
    const row = getDb().bookings.find((b) => b.status === 'pending')!;
    await api.reviewBooking(row, false, 'Hall under repair');
    expect(getDb().bookings.find((b) => b.id === row.id)!.remark).toBe('Hall under repair');
    expect(getDb().notifications[0].remark).toBe('Hall under repair');
  });
});

describe('popup rules', () => {
  beforeEach(() => resetDb());

  it('shows notices once and open complaints again until they are resolved', async () => {
    const user = getDb().users.find((u) => u.role === 'resident' && u.status === 'active') as never;
    const notice = getDb().notices[0].id;
    expect(reminders(getDb(), user, [notice]).some((r) => r.key === notice)).toBe(false);
    const row = getDb().complaints.find((c) => c.flatId === 'A-101' && c.status === 'in_progress')!;
    const key = `${row.id}:in_progress`;
    expect(reminders(getDb(), user, [key]).find((r) => r.key === key)?.every).toBe(10 * 60 * 60 * 1000);
    await api.setComplaintStatus(row, 'resolved');
    expect(reminders(getDb(), user, []).some((r) => r.module === 'complaints' && r.key.startsWith(row.id) && r.every)).toBe(false);
  });

  it('keeps one still-open notification per complaint', () => {
    api.remindComplaint('CMP-1:open', { role: 'treasurer' });
    api.remindComplaint('CMP-1:open', { role: 'treasurer' });
    expect(getDb().notifications.filter((n) => n.key === 'complaintPending')).toHaveLength(1);
  });
});
