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
  // One quick look first: creating tables one by one would slow every cold start.
  const names = [...COLLECTIONS, 'revision', 'sessions'];
  const found = await sql.query('SELECT count(*) AS n FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = ANY($1::text[])', [names]);
  if (Number(found.rows[0].n) < names.length) await createTables(sql);
  return sql;
}

async function createTables(sql: Sql) {
  for (const table of COLLECTIONS) await sql.query(`CREATE TABLE IF NOT EXISTS ${table} (id text PRIMARY KEY, seq bigserial, data jsonb NOT NULL)`);
  // Rises with every change, so that several running copies of the server stay in step.
  await sql.query('CREATE TABLE IF NOT EXISTS revision (id int PRIMARY KEY, n bigint NOT NULL)');
  await sql.query('INSERT INTO revision (id, n) VALUES (1, 0) ON CONFLICT (id) DO NOTHING');
  await sql.query('CREATE TABLE IF NOT EXISTS sessions (token text PRIMARY KEY, user_id text NOT NULL, expires timestamptz NOT NULL)');
}

/** Everything, read in one statement so that it is one consistent picture. Newest records first. */
export async function load(sql: Sql, db: Database) {
  const parts = COLLECTIONS.map((table) => `SELECT '${table}' AS t, data, seq FROM ${table}`);
  const { rows } = await sql.query(`SELECT 'revision' AS t, to_jsonb(n) AS data, 0 AS seq FROM revision UNION ALL ${parts.join(' UNION ALL ')} ORDER BY seq DESC`);
  for (const table of COLLECTIONS) db[table] = [];
  let revision = 0;
  for (const row of rows) {
    if (row.t === 'revision') revision = Number(row.data);
    else db[row.t as keyof Database].push(row.data as Row);
  }
  return { db, revision };
}

/** Someone else saved first. */
export class Conflict extends Error {}

/** Writes only what changed, all together or not at all. */
export async function save(sql: Sql, before: Database, after: Database, revision: number) {
  const changed = COLLECTIONS.filter((c) => before[c] !== after[c]);
  if (!changed.length) return false;
  await sql.transaction(async (query) => {
    const next = await query('UPDATE revision SET n = n + 1 WHERE id = 1 AND n = $1 RETURNING n', [revision]);
    if (!next.rows.length) throw new Conflict('busy');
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
