import { SOURCES } from "../config/sources.js";
import { isMain } from "../util/isMain.js";
import { query, closePool } from "../db/client.js";
import { dedupeHash } from "./dedupe.js";
import { extractFacts, fetchSource } from "./fetcher.js";

/**
 * Module 1 entry point: fetch all enabled sources, dedupe, store fact records.
 * Returns the number of newly inserted records.
 */
export async function runIngest(): Promise<number> {
  let inserted = 0;

  for (const source of SOURCES.filter((s) => s.enabled)) {
    try {
      const items = await fetchSource(source);
      console.log(`[ingest] ${source.name}: fetched ${items.length} items`);

      for (const item of items) {
        const hash = dedupeHash(item.url, item.headline);
        const { key_points, entities } = extractFacts(item);

        const res = await query(
          `INSERT INTO fact_records
             (dedupe_hash, headline_fact, key_points, entities, event_time,
              source_name, source_url, category)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (dedupe_hash) DO NOTHING
           RETURNING id`,
          [
            hash,
            item.headline,
            JSON.stringify(key_points),
            JSON.stringify(entities),
            item.publishedAt ? new Date(item.publishedAt) : null,
            item.sourceName,
            item.url,
            item.category,
          ],
        );
        if (res.rowCount && res.rowCount > 0) inserted++;
      }
    } catch (err) {
      // One bad source must not kill the whole run
      console.error(`[ingest] ${source.name} FAILED:`, err);
    }
  }

  console.log(`[ingest] done — ${inserted} new fact records`);
  return inserted;
}

// CLI: npm run ingest
if (isMain(import.meta.url)) {
  runIngest()
    .then(() => closePool())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
