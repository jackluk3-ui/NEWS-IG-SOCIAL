/**
 * Module 5: publish worker.
 *
 *   npm run publish:once    → process due drafts once, then exit
 *   npm run publish:worker  → keep checking every minute (long-running)
 *
 * Picks up drafts with status='approved' whose scheduled_at is due,
 * publishes via the IG Graph API, logs each attempt, retries up to
 * MAX_ATTEMPTS with backoff across runs, then marks 'failed'.
 */
import cron from "node-cron";
import { env } from "../config/env.js";
import { query, closePool } from "../db/client.js";
import { assembleCaptionText } from "../generate/index.js";
import { isMain } from "../util/isMain.js";
import { publicImageUrl } from "./imageHost.js";
import { publishToInstagram } from "./instagram.js";
import { nextFreeSlot } from "./scheduler.js";

const MAX_ATTEMPTS = 3;

/**
 * Assign the next free publish slot (08:00/12:30/20:00) to approved drafts
 * that don't have one yet. The dashboard only flips status → 'approved';
 * slot assignment lives here so the logic exists in exactly one place.
 */
export async function assignSlots(): Promise<void> {
  const unslotted = await query<{ id: string }>(
    `SELECT id FROM drafts
      WHERE status = 'approved' AND scheduled_at IS NULL
      ORDER BY updated_at ASC`,
  );
  if (unslotted.rows.length === 0) return;

  const takenRes = await query<{ scheduled_at: Date }>(
    `SELECT scheduled_at FROM drafts
      WHERE scheduled_at IS NOT NULL AND status IN ('approved','published')`,
  );
  const taken = takenRes.rows.map((r) => new Date(r.scheduled_at));

  for (const row of unslotted.rows) {
    const slot = nextFreeSlot(new Date(), taken, env.timezone);
    taken.push(slot);
    await query(`UPDATE drafts SET scheduled_at=$1, updated_at=now() WHERE id=$2`, [
      slot,
      row.id,
    ]);
    console.log(`[publish] draft ${row.id} scheduled for ${slot.toISOString()}`);
  }
}

interface DueDraft {
  id: string;
  headline: string;
  body: string;
  cta: string;
  hashtags: string[];
  image_file: string | null;
  source_name: string;
  source_url: string;
  attempts: number;
}

export async function publishDueDrafts(): Promise<void> {
  await assignSlots();

  const res = await query<DueDraft>(
    `SELECT d.id, d.headline, d.body, d.cta, d.hashtags, d.image_file,
            f.source_name, f.source_url,
            COALESCE((SELECT MAX(attempt) FROM publish_log pl WHERE pl.draft_id = d.id), 0) AS attempts
       FROM drafts d
       JOIN fact_records f ON f.id = d.fact_id
      WHERE d.status = 'approved'
        AND d.scheduled_at IS NOT NULL
        AND d.scheduled_at <= now()
      ORDER BY d.scheduled_at ASC`,
  );

  if (res.rows.length === 0) {
    console.log("[publish] nothing due");
    return;
  }

  for (const draft of res.rows) {
    const attempt = Number(draft.attempts) + 1;
    try {
      if (!draft.image_file) {
        throw new Error("Draft has no rendered cover image");
      }
      const imageUrl = await publicImageUrl(draft.image_file);
      const caption = assembleCaptionText(
        {
          headline: draft.headline,
          body: draft.body,
          cta: draft.cta,
          hashtags: draft.hashtags,
        },
        { name: draft.source_name, url: draft.source_url },
      );

      console.log(`[publish] draft ${draft.id} attempt ${attempt} ...`);
      const { mediaId } = await publishToInstagram({ imageUrl, caption });

      await query(
        `INSERT INTO publish_log (draft_id, attempt, ok, ig_media_id) VALUES ($1,$2,true,$3)`,
        [draft.id, attempt, mediaId],
      );
      await query(
        `UPDATE drafts SET status='published', updated_at=now() WHERE id=$1`,
        [draft.id],
      );
      console.log(`[publish] ✅ draft ${draft.id} → IG media ${mediaId}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[publish] ❌ draft ${draft.id} attempt ${attempt}: ${message}`);
      await query(
        `INSERT INTO publish_log (draft_id, attempt, ok, error) VALUES ($1,$2,false,$3)`,
        [draft.id, attempt, message],
      );
      if (attempt >= MAX_ATTEMPTS) {
        await query(
          `UPDATE drafts SET status='failed', updated_at=now() WHERE id=$1`,
          [draft.id],
        );
        console.error(`[publish] draft ${draft.id} marked FAILED after ${attempt} attempts`);
      }
      // else: stays 'approved' and is retried on the next worker tick
    }
  }
}

if (isMain(import.meta.url)) {
  const once = process.argv.includes("--once");
  if (once) {
    publishDueDrafts()
      .then(() => closePool())
      .catch((err) => {
        console.error(err);
        process.exit(1);
      });
  } else {
    console.log("[publish] worker started — checking every minute");
    cron.schedule("* * * * *", () => {
      publishDueDrafts().catch((err) => console.error("[publish] tick failed:", err));
    });
  }
}
