/** Production server: the built app and the API on one port. Run with `npm start`. */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { start } from './app';
import { loadEnv } from './env';

loadEnv();
const api = await start();
const root = resolve('dist');
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json' };

createServer(async (req, res) => {
  if (req.url?.startsWith('/api/')) return void api(req, res);
  let file = join(root, normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://local').pathname)));
  if (!file.startsWith(root + sep) || !extname(file)) file = join(root, 'index.html');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', ...(file.includes(`${sep}assets${sep}`) && { 'Cache-Control': 'public, max-age=31536000, immutable' }) });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(Number(process.env.PORT ?? 4173), () => console.log(`SocietySphere on http://localhost:${process.env.PORT ?? 4173}`));
