/** The API. Data is kept in memory for fast reading and every change is saved to the database first. */
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as logic from '../src/services/logic';
import { emptyDb, getDb, setDb } from '../src/services/store';
import type { Database, Row, User } from '../src/types';
import { connect, load, save, type Sql } from './db';
import { actions, visibleTo } from './rules';
import { checkPassword, hashPassword, hashToken, newToken, strongPassword } from './security';

/** A new society: the building's flats, all vacant, and nothing else. */
function flats(): Row[] {
  return ['A', 'B', 'C'].flatMap((wing) => Array.from({ length: 32 }, (_, i) => {
    const floor = Math.floor(i / 4) + 1;
    const unit = (i % 4) + 1;
    return { id: `${wing}-${floor}0${unit}`, wing, floor, number: `${floor}0${unit}`, status: 'vacant', area: unit % 2 ? 850 : 1150, flatType: unit % 2 ? '1BHK' : '2BHK', attention: false, ownerName: '', ownerPhone: '' };
  }));
}

export async function createApp(sql: Sql, env: Record<string, string | undefined> = process.env) {
  /** What is safely stored. Readers only ever see this. */
  let saved = await load(sql, emptyDb());
  let version = 1;
  const boot = randomUUID().slice(0, 8);
  const sessions = new Map<string, { userId: string; expires: number }>();
  for (const row of (await sql.query('SELECT token, user_id, expires FROM sessions WHERE expires > now()')).rows) {
    sessions.set(row.token, { userId: row.user_id, expires: new Date(row.expires).getTime() });
  }
  const failures = new Map<string, { count: number; until: number }>();

  let queue: Promise<unknown> = Promise.resolve();
  /** One change at a time, so two people can never overwrite each other. */
  function write<T>(work: () => T | Promise<T>): Promise<T> {
    const run = queue.then(async () => {
      setDb(saved);
      const result = await work();
      const after = getDb();
      if (await save(sql, saved, after)) {
        saved = after;
        version++;
      }
      return result;
    });
    queue = run.catch(() => setDb(saved));
    return run;
  }

  await write(async () => {
    const db = getDb();
    const next = { ...db };
    if (!db.flats.length) next.flats = flats();
    if (!db.users.some((u) => u.role === 'secretary')) {
      const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: name } = env;
      if (!email || !strongPassword(password)) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters, a capital and a number) in the .env file.');
      next.users = [{ id: 'U-ADMIN', name: name || 'Secretary', email, password: hashPassword(password), role: 'secretary', phone: '', status: 'active' }, ...db.users];
    }
    setDb(next);
  });

  const stamp = (user: User) => `${boot}.${version}.${user.id}`;
  const state = (user: User) => ({ db: visibleTo(saved, user), version: stamp(user) });
  const account = (email: unknown) => saved.users.find((u) => u.email.toLowerCase() === String(email ?? '').trim().toLowerCase());

  function signedIn(token: string) {
    const session = sessions.get(hashToken(token));
    const user = session && session.expires > Date.now() ? saved.users.find((u) => u.id === session.userId && u.status === 'active') : undefined;
    if (!user) throw new Error('signedOut');
    return user as unknown as User;
  }

  /** Slows down password guessing. */
  function attempt(key: string, check: () => Row | undefined): Row {
    const failed = failures.get(key);
    if (failed && failed.count >= 8 && failed.until > Date.now()) throw new Error('tooMany');
    const user = check();
    if (!user) {
      failures.set(key, { count: (failed && failed.until > Date.now() ? failed.count : 0) + 1, until: Date.now() + 5 * 60_000 });
      throw new Error('invalidLogin');
    }
    failures.delete(key);
    return user;
  }

  async function handle(path: string, body: any, token: string, query: URLSearchParams): Promise<unknown> {
    if (path === 'login') {
      const id = String(body.identifier ?? '').trim().toLowerCase();
      const user = attempt(id, () => saved.users.find((u) => [u.email.toLowerCase(), u.email.split('@')[0].toLowerCase()].includes(id) && checkPassword(String(body.password), u.password)));
      if (user.status === 'pending') throw new Error('pendingAccount');
      if (user.status !== 'active') throw new Error('inactiveAccount');
      const fresh = newToken();
      const expires = Date.now() + 30 * 86_400_000;
      await sql.query('INSERT INTO sessions (token, user_id, expires) VALUES ($1, $2, $3)', [hashToken(fresh), user.id, new Date(expires).toISOString()]);
      sessions.set(hashToken(fresh), { userId: user.id, expires });
      const me = user as unknown as User;
      return { token: fresh, user: visibleTo(saved, me).me[0], state: state(me) };
    }
    if (path === 'register') {
      await write(async () => {
        const email = String(body.email ?? '').trim();
        const role = String(body.role);
        if (env.INVITE_CODE && String(body.society ?? '').trim().toUpperCase() !== env.INVITE_CODE.toUpperCase()) throw new Error('societyCode');
        if (!['resident', 'treasurer', 'committee', 'watchman'].includes(role)) throw new Error('notAllowed');
        if (!/^\S+@\S+\.\S+$/.test(email) || String(body.name ?? '').trim().length < 2 || !/^\d{10}$/.test(String(body.phone))) throw new Error('generic');
        if (!strongPassword(body.password)) throw new Error('password');
        if (account(email)) throw new Error('emailTaken');
        const flatId = role === 'resident' ? String(body.flatId) : undefined;
        if (flatId !== undefined && !saved.flats.some((f) => f.id === flatId)) throw new Error('flat');
        await logic.create('users', {
          name: String(body.name).trim().slice(0, 80), email, phone: String(body.phone), password: hashPassword(body.password), role, status: 'pending',
          ...(flatId && { flatId, residentType: body.residentType === 'tenant' ? 'tenant' : 'owner' }),
        });
        logic.notify('secretary', 'newRegistration', 'residents');
      });
      return { ok: true };
    }
    if (path === 'registration') {
      const user = attempt(`r:${String(body.email).toLowerCase()}`, () => {
        const found = account(body.email);
        return found && checkPassword(String(body.password), found.password) ? found : undefined;
      });
      return { status: user.status, remark: user.remark };
    }
    const user = signedIn(token);
    if (path === 'state') return query.get('v') === stamp(user) ? { same: true } : state(user);
    if (path === 'logout') {
      sessions.delete(hashToken(token));
      await sql.query('DELETE FROM sessions WHERE token = $1', [hashToken(token)]);
      return { ok: true };
    }
    if (path === 'rpc') {
      const action = Object.hasOwn(actions, body.fn) ? actions[body.fn] : undefined;
      if (!action || !Array.isArray(body.args)) throw new Error('notFound');
      const result = await write(async () => {
        const out = (await action(signedIn(token), ...body.args)) as Row | number | undefined;
        return out && typeof out === 'object' ? { ...out, password: undefined } : out;
      });
      return { result, state: state(signedIn(token)) };
    }
    throw new Error('notFound');
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    const send = (status: number, data: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url ?? '/', 'http://local');
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 3_000_000) throw new Error('tooLarge');
      }
      // Only JSON is accepted, so another website cannot post a plain form here.
      if (req.method === 'POST' && !req.headers['content-type']?.startsWith('application/json')) throw new Error('notAllowed');
      const token = req.headers.authorization?.replace('Bearer ', '') ?? '';
      send(200, await handle(url.pathname.replace(/^\/api\//, ''), raw ? JSON.parse(raw) : {}, token, url.searchParams));
    } catch (error) {
      const message = (error as Error).message;
      // Database and programming errors are logged, not shown.
      const known = /^[a-zA-Z]+$/.test(message);
      if (!known) console.error(error);
      send(message === 'signedOut' ? 401 : known ? 400 : 500, { error: known ? message : 'generic' });
    }
  };
}

export async function start() {
  return createApp(await connect());
}

export type { Database };
