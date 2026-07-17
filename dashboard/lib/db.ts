import { Pool, type QueryResult, type QueryResultRow } from "pg";

// Reuse one pool across hot reloads in dev
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export function getPool(): Pool {
  if (!globalForPg.pgPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set (dashboard/.env.local or root .env)");
    globalForPg.pgPool = new Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("supabase.co") ? { rejectUnauthorized: false } : undefined,
    });
  }
  return globalForPg.pgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}
