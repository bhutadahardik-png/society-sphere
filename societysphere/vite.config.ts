import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Serves the API from the same dev server, so `npm run dev` starts everything. */
function api(): Plugin {
  let ready: Promise<(req: IncomingMessage, res: ServerResponse) => unknown> | undefined;
  return {
    name: 'societysphere-api',
    configureServer(server) {
      const boot = async () => {
        (await server.ssrLoadModule('/server/env.ts')).loadEnv();
        return (await server.ssrLoadModule('/server/app.ts')).start();
      };
      const run = () => (ready ??= boot().catch((error) => { ready = undefined; throw error; }));
      server.httpServer?.once('listening', () => void run().catch((error) => console.error(error.message)));
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        run().then((handle) => handle(req, res)).catch((error) => {
          console.error(error.message);
          res.writeHead(500, { 'Content-Type': 'application/json' }).end('{"error":"generic"}');
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), api()],
  server: { port: 5173, watch: { ignored: ['**/.data/**'] }, fs: { deny: ['.env', '.env.*', '.data/**'] } },
  build: { chunkSizeWarningLimit: 1200 },
});
