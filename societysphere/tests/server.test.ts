import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app';
import { connect, load, save, type Sql } from '../server/db';
import { emptyDb } from '../src/services/store';

const env = { ADMIN_EMAIL: 'sec@test.in', ADMIN_PASSWORD: 'Admin@123', INVITE_CODE: 'JOIN' };
let sql: Sql;
let server: ReturnType<typeof createServer>;
let base = '';

async function call(path: string, body?: unknown, token?: string) {
  const res = await fetch(`${base}/api/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() as any };
}
const rpc = (token: string, fn: string, ...args: unknown[]) => call('rpc', { fn, args }, token);
const login = async (identifier: string, password: string) => (await call('login', { identifier, password })).data;

async function listen() {
  const handle = await createApp(sql, env);
  server = createServer((req, res) => void handle(req, res));
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeAll(async () => { sql = await connect('', null); await listen(); }, 60_000);
afterAll(() => void server.close());

describe('server', () => {
  let secretary = '';
  let resident = '';

  it('starts empty, with only the Secretary', async () => {
    const data = await login('sec@test.in', 'Admin@123');
    secretary = data.token;
    expect(data.state.db.users).toHaveLength(1);
    expect(data.state.db.flats).toHaveLength(96);
    expect(data.state.db.notices).toHaveLength(0);
    expect(JSON.stringify(data)).not.toContain('password');
  });

  it('lets a member in only after approval', async () => {
    const member = { name: 'New Member', email: 'm@test.in', phone: '9876500000', password: 'Secret123', role: 'resident', flatId: 'B-101' };
    expect((await call('register', { ...member, society: 'WRONG' })).data.error).toBe('societyCode');
    expect((await call('register', { ...member, society: 'join', role: 'secretary' })).data.error).toBe('notAllowed');
    expect((await call('register', { ...member, society: 'join' })).status).toBe(200);
    expect((await call('login', { identifier: 'm@test.in', password: 'Secret123' })).data.error).toBe('pendingAccount');
    const id = (await call('state', undefined, secretary)).data.db.users.find((u: any) => u.email === 'm@test.in').id;
    await rpc(secretary, 'reviewUser', id, true, 'Welcome');
    resident = (await login('m@test.in', 'Secret123')).token;
    expect(resident).toBeTruthy();
  });

  it('refuses what a role may not do', async () => {
    expect((await call('state')).status).toBe(401);
    expect((await rpc(resident, 'create', 'notices', { title: 'x' })).data.error).toBe('notAllowed');
    expect((await rpc(resident, 'update', 'users', 'U-ADMIN', { name: 'x' })).data.error).toBe('notAllowed');
    const booked = await rpc(resident, 'create', 'bookings', { facility: 'hall', date: '2099-01-01', slot: 'morning', occasion: 'wedding', status: 'approved', flatId: 'A-101' });
    expect(booked.data.result).toMatchObject({ status: 'pending', flatId: 'B-101' });
    expect((await rpc(resident, 'reviewBooking', booked.data.result.id, true)).data.error).toBe('notAllowed');
    expect((await rpc(secretary, 'reviewBooking', booked.data.result.id, true)).status).toBe(200);
  });

  it('lets members add and remove only their own profile photo', async () => {
    const me = async () => (await call('state', undefined, resident)).data.db.me[0];
    const { id } = await me();
    const photo = 'data:image/jpeg;base64,AAAA';
    expect((await rpc(resident, 'update', 'users', id, { photo })).status).toBe(200);
    expect((await me()).photo).toBe(photo);
    expect((await rpc(resident, 'update', 'users', id, { photo: 'https://example.com/a.jpg' })).data.error).toBe('notAllowed');
    expect((await rpc(resident, 'update', 'users', id, { photo: photo + 'A'.repeat(150_000) })).data.error).toBe('notAllowed');
    expect((await rpc(resident, 'update', 'users', 'U-ADMIN', { photo })).data.error).toBe('notAllowed');
    await rpc(resident, 'update', 'users', id, { photo: '' });
    expect((await me()).photo).toBe('');
  });

  // Two copies of the server, as on Vercel. (In one test process they share memory, so they take turns.)
  it('keeps two copies of the server in step', async () => {
    const other = await createApp(sql, env);
    const second = createServer((req, res) => void other(req, res));
    await new Promise<void>((r) => second.listen(0, r));
    const first = base;
    const there = `http://127.0.0.1:${(second.address() as AddressInfo).port}`;
    const add = (title: string) => rpc(secretary, 'create', 'notices', { title, category: 'general', body: 'b' });
    const titles = async () => (await call('state', undefined, secretary)).data.db.notices.map((n: any) => n.title).sort();
    await add('one');
    base = there;
    await add('two');
    base = first;
    await add('three');
    expect(await titles()).toEqual(['one', 'three', 'two']);
    base = there;
    expect(await titles()).toEqual(['one', 'three', 'two']);
    base = first;
    second.close();
  });

  it('refuses to save over newer data', async () => {
    const { db, revision } = await load(sql, emptyDb());
    const changed = { ...db, notices: [] };
    await expect(save(sql, db, changed, revision - 1)).rejects.toThrow('busy');
    expect((await load(sql, emptyDb())).db.notices).toHaveLength(db.notices.length);
  });

  it('keeps the data after a restart', async () => {
    server.close();
    await listen();
    const { db } = (await call('state', undefined, resident)).data;
    expect(db.bookings).toMatchObject([{ status: 'approved' }]);
    expect(db.users.every((u: any) => !u.password)).toBe(true);
  });
});
