import pg from "pg";
import { env } from "../config/env.js";

let pool: pg.Pool | undefined;

/** Lazily-created shared connection pool. */
export function getPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: env.databaseUrl,
      max: 5,
      // Supabase requires TLS; local Postgres usually doesn't. `sslmode` in the
      // URL wins — this is just a sane default for *.supabase.co hosts.
      ssl: env.databaseUrl.includes("supabase.co")
        ? { rejectUnauthorized: false }
        : undefined,
    });
  }
  return pool;
}

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<pg.QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
