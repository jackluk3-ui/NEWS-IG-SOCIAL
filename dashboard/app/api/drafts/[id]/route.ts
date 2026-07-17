import { NextRequest, NextResponse } from "next/server";
import { sessionCookieName, verifySessionToken } from "@/lib/auth";
import { query } from "@/lib/db";

/**
 * Draft actions (posted from plain HTML forms):
 *   approve   → status 'approved' (publish worker assigns the next free slot)
 *   reject    → status 'rejected'
 *   unapprove → back to 'pending', clears the slot
 *   repend    → rejected/failed back to 'pending'
 *   save      → update headline/body/cta/hashtags (stays 'pending')
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!verifySessionToken(req.cookies.get(sessionCookieName())?.value)) {
    return NextResponse.redirect(new URL("/login", req.url), 303);
  }

  const { id } = await params;
  const form = await req.formData();
  const action = String(form.get("action") ?? "");

  switch (action) {
    case "approve":
      await query(
        `UPDATE drafts SET status='approved', scheduled_at=NULL, updated_at=now()
          WHERE id=$1 AND status='pending'`,
        [id],
      );
      break;

    case "reject":
      await query(
        `UPDATE drafts SET status='rejected', scheduled_at=NULL, updated_at=now()
          WHERE id=$1 AND status='pending'`,
        [id],
      );
      break;

    case "unapprove":
      await query(
        `UPDATE drafts SET status='pending', scheduled_at=NULL, updated_at=now()
          WHERE id=$1 AND status='approved'`,
        [id],
      );
      break;

    case "repend":
      await query(
        `UPDATE drafts SET status='pending', scheduled_at=NULL, updated_at=now()
          WHERE id=$1 AND status IN ('rejected','failed')`,
        [id],
      );
      break;

    case "save": {
      const headline = String(form.get("headline") ?? "").trim();
      const body = String(form.get("body") ?? "").trim();
      const cta = String(form.get("cta") ?? "").trim();
      const hashtags = String(form.get("hashtags") ?? "")
        .split(/\s+/)
        .filter(Boolean);
      if (!headline || !body || !cta) {
        return NextResponse.json({ error: "headline/body/cta required" }, { status: 400 });
      }
      await query(
        `UPDATE drafts
            SET headline=$1, body=$2, cta=$3, hashtags=$4, updated_at=now()
          WHERE id=$5`,
        [headline, body, cta, JSON.stringify(hashtags), id],
      );
      break;
    }

    default:
      return NextResponse.json({ error: `unknown action: ${action}` }, { status: 400 });
  }

  return NextResponse.redirect(new URL("/", req.url), 303);
}
