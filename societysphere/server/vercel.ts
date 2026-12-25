/** The API as a Vercel function. Built into server-dist/ and loaded by api/index.js. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app';
import { connect } from './db';

// Vercel's clock is UTC; dates and gate times must be Indian time.
process.env.TZ = 'Asia/Kolkata';

let ready: ReturnType<typeof createApp> | undefined;

async function boot() {
  const env = process.env;
  const url = env.DATABASE_URL || env.DATABASE_DATABASE_URL || env.POSTGRES_URL;
  if (!url) throw new Error('DATABASE_URL is not set in the Vercel project settings.');
  return createApp(await connect(url));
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
    console.error((error as Error).message);
    res.writeHead(500, { 'Content-Type': 'application/json' }).end('{"error":"generic"}');
  }
}
