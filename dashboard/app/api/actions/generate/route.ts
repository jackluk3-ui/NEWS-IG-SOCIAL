import { NextRequest, NextResponse } from "next/server";
import { sessionCookieName, verifySessionToken } from "@/lib/auth";
import { query } from "@/lib/db";
import { runBackend } from "@/lib/runner";

export const maxDuration = 600;

/**
 * 「生成」 button: draft captions + covers for fact records found by 「尋找」.
 * Runs the pipeline WITHOUT re-ingesting (--no-ingest), up to 3 drafts a click.
 */
export async function POST(req: NextRequest) {
  if (!verifySessionToken(req.cookies.get(sessionCookieName())?.value)) {
    return NextResponse.redirect(new URL("/login", req.url), 303);
  }

  const before = await countPending();
  const result = await runBackend("pipeline", ["--no-ingest", "--limit", "3"], 8 * 60_000);
  const after = await countPending();

  const made = Math.max(0, after - before);
  const msg = result.ok
    ? `generated=${made}`
    : `error=${encodeURIComponent(result.output.slice(-300))}`;
  return NextResponse.redirect(new URL(`/?${msg}`, req.url), 303);
}

async function countPending(): Promise<number> {
  const r = await query<{ n: string }>(
    `SELECT count(*)::text AS n FROM drafts WHERE status='pending'`,
  );
  return Number(r.rows[0]?.n ?? 0);
}
