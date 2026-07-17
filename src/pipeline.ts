/**
 * Daily pipeline: ingest → generate captions → render covers → create drafts.
 *
 *   npm run pipeline               → full run
 *   npm run pipeline -- --limit 3  → cap how many new drafts to create
 *
 * Drafts land with status='pending' for review in the dashboard.
 */
import { closePool, query } from "./db/client.js";
import { generateCaption } from "./generate/index.js";
import { renderCover, closeBrowser } from "./image/index.js";
import { runIngest } from "./ingest/index.js";
import type { FactRecord } from "./ingest/types.js";
import { isMain } from "./util/isMain.js";

export async function runPipeline(limit = 10, opts: { ingest?: boolean } = {}): Promise<void> {
  // 1) Ingest fresh facts (skippable — the dashboard's 「尋找」 button ingests separately)
  if (opts.ingest !== false) {
    await runIngest();
  }

  // 2) Pick undrafted fact records
  const facts = await query<FactRecord>(
    `SELECT id, headline_fact, key_points, entities, event_time,
            source_name, source_url, category
       FROM fact_records
      WHERE status = 'new'
      ORDER BY fetched_at DESC
      LIMIT $1`,
    [limit],
  );
  console.log(`[pipeline] drafting ${facts.rows.length} fact record(s)`);

  for (const fact of facts.rows) {
    try {
      // 3) Original branded caption via Claude
      const caption = await generateCaption(fact);

      // 4) Insert draft first so we have its id for the image filename
      const draftRes = await query<{ id: string }>(
        `INSERT INTO drafts (fact_id, headline, body, cta, hashtags)
         VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [
          fact.id,
          caption.headline,
          caption.body,
          caption.cta,
          JSON.stringify(caption.hashtags),
        ],
      );
      const draftId = draftRes.rows[0].id;

      // 5) Render the cover
      const imageFile = await renderCover({
        draftId,
        headline: caption.headline,
        category: fact.category,
        sourceName: fact.source_name,
      });
      await query(`UPDATE drafts SET image_file=$1, updated_at=now() WHERE id=$2`, [
        imageFile,
        draftId,
      ]);

      // 6) Mark the fact as drafted
      await query(`UPDATE fact_records SET status='drafted' WHERE id=$1`, [fact.id]);
      console.log(`[pipeline] ✅ draft ${draftId} — ${caption.headline}`);
    } catch (err) {
      console.error(`[pipeline] ❌ fact ${fact.id} (${fact.headline_fact}):`, err);
      // leave the fact as 'new' so a later run can retry it
    }
  }
}

if (isMain(import.meta.url)) {
  const limitIdx = process.argv.indexOf("--limit");
  const limit = limitIdx > -1 ? Number(process.argv[limitIdx + 1]) || 10 : 10;
  const noIngest = process.argv.includes("--no-ingest");
  runPipeline(limit, { ingest: !noIngest })
    .then(async () => {
      await closeBrowser();
      await closePool();
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
