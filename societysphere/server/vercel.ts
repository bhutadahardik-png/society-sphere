/** The API as a Vercel function. Built into server-dist/ and loaded by api/index.js. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app';
import { connect } from './db';

// Vercel's clock is UTC; dates and gate times must be Indian time.
process.env.TZ = 'Asia/Kolkata';

let ready: ReturnType<typeof createApp> | undefined;

async function boot() {
  const env = process.env;
  // Copy-and-paste often brings spaces, quotes or the "DATABASE_URL=" part along.
  const url = (env.DATABASE_URL || env.DATABASE_DATABASE_URL || env.POSTGRES_URL || '').trim().replace(/^DATABASE_URL=/, '').replace(/^["']|["']$/g, '');
  if (!url) throw new Error('databaseNotSet');
  if (!/^postgres(ql)?:\/\//.test(url)) throw new Error('databaseAddressWrong');
  const sql = await connect(url).catch((error) => {
    console.error(error.message);
    throw new Error('databaseUnreachable');
  });
  return createApp(sql);
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  // vercel.json sends /api/<name> here as /api?route=<name>.
  const url = new URL(req.url ?? '/', 'http://local');
  const route = url.searchParams.get('route');
  if (route) {
    url.searchParams.delete('route');
    req.url = `/api/${route}${url.search}`;
  }
  try {
    const handle = await (ready ??= boot());
    await handle(req, res);
  } catch (error) {
    ready = undefined;
    const message = (error as Error).message;
    console.error(message);
    // Only our own short codes are shown; other errors may contain private details.
    const code = /^(database[A-Za-z]+)$/.test(message) ? message : message.startsWith('Set ADMIN_EMAIL') ? 'adminNotSet' : 'generic';
    res.writeHead(500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: code }));
  }
}
