import { NextRequest, NextResponse } from "next/server";
import { sessionCookieName, verifySessionToken } from "@/lib/auth";
import { query } from "@/lib/db";
import { runBackend } from "@/lib/runner";

export const maxDuration = 300;

/** 「尋找」 button: fetch the latest items from all enabled sources. */
export async function POST(req: NextRequest) {
  if (!verifySessionToken(req.cookies.get(sessionCookieName())?.value)) {
    return NextResponse.redirect(new URL("/login", req.url), 303);
  }

  const before = await countNew();
  const result = await runBackend("ingest", [], 3 * 60_000);
  const after = await countNew();

  const found = Math.max(0, after - before);
  const msg = result.ok
    ? `found=${found}`
    : `error=${encodeURIComponent(result.output.slice(-300))}`;
  return NextResponse.redirect(new URL(`/?${msg}`, req.url), 303);
}

async function countNew(): Promise<number> {
  const r = await query<{ n: string }>(
    `SELECT count(*)::text AS n FROM fact_records WHERE status='new'`,
  );
  return Number(r.rows[0]?.n ?? 0);
}
