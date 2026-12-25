/** Saves the data in Postgres. DATABASE_URL = Neon; without it, a local Postgres file is used. */
import { mkdirSync } from 'node:fs';
import { COLLECTIONS } from '../src/services/store';
import type { Database, Row } from '../src/types';

type Query = (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>;
export interface Sql {
  query: Query;
  transaction: (work: (query: Query) => Promise<void>) => Promise<void>;
}

export async function connect(url = process.env.DATABASE_URL, folder: string | null = '.data/postgres'): Promise<Sql> {
  let sql: Sql;
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    pool.on('error', (error) => console.error('Database connection lost:', error.message));
    sql = {
      query: (text, params) => pool.query(text, params),
      transaction: async (work) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await work((text, params) => client.query(text, params));
          await client.query('COMMIT');
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      },
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (folder) mkdirSync(folder, { recursive: true });
    const lite = new PGlite(folder ?? undefined);
    sql = {
      query: (text, params) => lite.query(text, params as any[]),
      transaction: async (work) => { await lite.transaction((tx) => work((text, params) => tx.query(text, params as any[]))); },
    };
  }
  for (const table of COLLECTIONS) await sql.query(`CREATE TABLE IF NOT EXISTS ${table} (id text PRIMARY KEY, seq bigserial, data jsonb NOT NULL)`);
  await sql.query('CREATE TABLE IF NOT EXISTS sessions (token text PRIMARY KEY, user_id text NOT NULL, expires timestamptz NOT NULL)');
  return sql;
}

/** Newest first, the order the screens expect. */
export async function load(sql: Sql, db: Database) {
  await Promise.all(COLLECTIONS.map(async (table) => {
    db[table] = (await sql.query(`SELECT data FROM ${table} ORDER BY seq DESC`)).rows.map((r) => r.data as Row);
  }));
  return db;
}

/** Writes only what changed, all together or not at all. */
export async function save(sql: Sql, before: Database, after: Database) {
  const changed = COLLECTIONS.filter((c) => before[c] !== after[c]);
  if (!changed.length) return false;
  await sql.transaction(async (query) => {
    for (const table of changed) {
      const old = new Map(before[table].map((r) => [r.id, r]));
      // Oldest first, so that new records get rising sequence numbers.
      const upserts = after[table].filter((r) => old.get(r.id) !== r).reverse();
      const kept = new Set(after[table].map((r) => r.id));
      const gone = before[table].filter((r) => !kept.has(r.id)).map((r) => r.id);
      if (upserts.length) {
        await query(`INSERT INTO ${table} (id, data) SELECT value->>'id', value FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY AS t(value, n) ORDER BY n
          ON CONFLICT (id) DO UPDATE SET data = excluded.data`, [JSON.stringify(upserts)]);
      }
      if (gone.length) await query(`DELETE FROM ${table} WHERE id = ANY($1::text[])`, [gone]);
    }
  });
  return true;
}
