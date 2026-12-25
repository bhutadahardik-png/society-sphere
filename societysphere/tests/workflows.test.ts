/** Every role's main actions, sent through the real server and rules. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app';
import { connect } from '../server/db';
import { day } from '../src/utils/format';

let base = '';
let server: ReturnType<typeof createServer>;
const token: Record<string, string> = {};

async function call(path: string, body?: unknown, auth?: string) {
  const res = await fetch(`${base}/api/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: `Bearer ${auth}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return await res.json() as any;
}
/** Runs an action and fails loudly if the server refuses it. */
async function run(role: string, fn: string, ...args: unknown[]) {
  const data = await call('rpc', { fn, args }, token[role]);
  if (data.error) throw new Error(`${role} ${fn}: ${data.error}`);
  return data.result;
}
const see = async (role: string) => (await call('state', undefined, token[role])).db;

beforeAll(async () => {
  const handle = await createApp(await connect('', null), { ADMIN_EMAIL: 'secretary@t.in', ADMIN_PASSWORD: 'Admin@123' });
  server = createServer((req, res) => void handle(req, res));
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  token.secretary = (await call('login', { identifier: 'secretary@t.in', password: 'Admin@123' })).token;
  for (const role of ['treasurer', 'committee', 'watchman', 'resident']) {
    const email = `${role}@t.in`;
    await call('register', { name: role, email, phone: '9000000000', password: 'Member@123', role, ...(role === 'resident' && { flatId: 'A-101' }) });
    const id = (await see('secretary')).users.find((u: any) => u.email === email).id;
    await run('secretary', 'reviewUser', id, true);
    token[role] = (await call('login', { identifier: email, password: 'Member@123' })).token;
  }
}, 60_000);
afterAll(() => void server.close());

describe('workflows through the server', () => {
  it('notices', async () => {
    await run('secretary', 'create', 'notices', { title: 'Meeting', category: 'meeting', body: 'Sunday' });
    expect((await see('resident')).notices).toHaveLength(1);
  });

  it('maintenance bill, payment and verification', async () => {
    expect(await run('treasurer', 'generateBills')).toBe(1);
    const bill = (await see('resident')).bills[0];
    await run('treasurer', 'sendPaymentReminder', 'A-101');
    await run('resident', 'submitPayment', bill.id, 'upi', 'REF1', '', day(), '');
    await run('treasurer', 'reviewPayment', (await see('treasurer')).payments[0].id, true);
    expect((await see('resident')).bills[0].status).toBe('paid');
  });

  it('expense added by the treasurer and approved by the secretary', async () => {
    const row = await run('treasurer', 'create', 'expenses', { title: 'Lift', category: 'lift', amount: 500, date: day() });
    await run('secretary', 'update', 'expenses', row.id, { status: 'approved', remark: 'ok' });
    expect((await see('resident')).expenses[0].status).toBe('approved');
  });

  it('visitor at the gate', async () => {
    const row = await run('watchman', 'sendVisitor', { name: 'Guest', phone: '9111111111', purpose: 'guest', flatId: 'A-101' });
    await run('resident', 'answerVisitor', row.id, true);
    await run('watchman', 'update', 'visitors', row.id, { status: 'inside', entryAt: '10:00' });
    await run('watchman', 'update', 'visitors', row.id, { status: 'exited', exitAt: '11:00' });
    expect((await see('resident')).visitors[0].status).toBe('exited');
  });

  it('complaint from a resident, handled to closing', async () => {
    const row = await run('resident', 'raiseComplaint', { to: 'secretary', category: 'plumbing', title: 'Leak', description: 'Water', priority: 'high' });
    expect(row.flatId).toBe('A-101');
    await run('secretary', 'setComplaintStatus', row.id, 'in_progress', { remark: 'looking' });
    await run('secretary', 'addComplaintUpdate', row.id, 'Plumber called');
    await run('secretary', 'setComplaintStatus', row.id, 'resolved', { workNote: 'Fixed' });
    await run('resident', 'setComplaintStatus', row.id, 'closed', {});
    expect((await see('resident')).complaints[0].status).toBe('closed');
  });

  it('complaints between staff', async () => {
    const toGate = await run('resident', 'raiseComplaint', { to: 'watchman', category: 'security', title: 'Gate', description: 'Open', priority: 'low' });
    await run('watchman', 'forwardComplaint', toGate.id);
    await run('watchman', 'raiseComplaint', { to: 'secretary', category: 'electrical', title: 'Light', description: 'Off', priority: 'low' });
    await run('committee', 'raiseComplaint', { to: 'secretary', category: 'cleaning', title: 'Dust', description: 'Stairs', priority: 'low' });
    await run('secretary', 'raiseComplaint', { to: 'resident', flatId: 'A-101', category: 'resident', aboutFlat: 'A-101', title: 'Parking', description: 'Wrong slot', priority: 'low' });
    expect((await see('secretary')).complaints.length).toBeGreaterThanOrEqual(5);
    expect((await see('resident')).complaints.some((c: any) => c.title === 'Parking')).toBe(true);
  });

  it('booking, documents, polls and parking', async () => {
    const booking = await run('resident', 'create', 'bookings', { facility: 'hall', date: day(3), slot: 'morning', occasion: 'wedding' });
    await run('secretary', 'reviewBooking', booking.id, true, 'Enjoy');
    const doc = await run('committee', 'create', 'documents', { title: 'Rules', category: 'rules', body: 'Text' });
    expect((await see('resident')).documents).toHaveLength(0);
    await run('secretary', 'reviewDocument', doc.id, true);
    expect((await see('resident')).documents).toHaveLength(1);
    const poll = await run('committee', 'create', 'polls', { question: 'Q', options: ['a', 'b'], closes: day(2), to: '' });
    for (const role of ['resident', 'treasurer', 'watchman']) await run(role, 'vote', poll.id, 0);
    await run('secretary', 'create', 'parking', { parkingSlot: 'P1', flatId: 'A-101', vehicleType: 'car', vehicleNo: 'MH01' });
    expect((await see('watchman')).parking).toHaveLength(1);
    expect((await see('resident')).parking).toHaveLength(0);
  });

  it('flat edit, profile, notifications and passwords', async () => {
    await run('secretary', 'update', 'flats', 'A-102', { status: 'occupied', ownerName: 'Owner' });
    await run('resident', 'update', 'users', (await see('resident')).me[0].id, { name: 'New name', phone: '9222222222' });
    const note = (await see('resident')).notifications[0];
    await run('resident', 'update', 'notifications', note.id, { readBy: [] });
    await run('resident', 'changePassword', 'Member@123', 'Changed@123');
    await run('secretary', 'resetPassword', (await see('resident')).me[0].id, 'Reset@1234');
    expect((await call('login', { identifier: 'resident@t.in', password: 'Reset@1234' })).token).toBeTruthy();
  });
});
