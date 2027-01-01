import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { MIGRATIONS } from './migrations.js';
import * as schema from './schema.js';

export type ProbeDatabase = NodePgDatabase<typeof schema>;

export interface DbConnection {
  pool: Pool;
  db: ProbeDatabase;
  close(): Promise<void>;
}

export const DEFAULT_DATABASE_URL = 'postgres://probe:probe@localhost:5432/probe';

export function createDb(databaseUrl = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL): DbConnection {
  // Connection string contains credentials by design — never log it.
  const pool = new Pool({ connectionString: databaseUrl, max: 5 });
  const db = drizzle(pool, { schema });
  return {
    pool,
    db,
    async close() {
      await pool.end();
    },
  };
}

export async function checkDatabase(connection: DbConnection): Promise<boolean> {
  try {
    await connection.pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function runMigrations(connection: DbConnection): Promise<string[]> {
  await connection.pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  const applied: string[] = [];
  for (const migration of MIGRATIONS) {
    const existing = await connection.pool.query('SELECT version FROM schema_migrations WHERE version = $1', [
      migration.version,
    ]);
    if (existing.rowCount && existing.rowCount > 0) continue;
    // Each migration is applied transactionally.
    const client = await connection.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(migration.sql);
      await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [migration.version]);
      await client.query('COMMIT');
      applied.push(migration.version);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  return applied;
}

export { schema };
