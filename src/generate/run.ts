/**
 * CLI test for Module 2: generate a caption for ONE fact record.
 *
 *   npm run generate            → uses the oldest 'new' fact record in the DB
 *   npm run generate -- --demo  → uses a built-in demo fact (no DB needed)
 */
import { closePool, query } from "../db/client.js";
import type { FactRecord } from "../ingest/types.js";
import { generateCaption, assembleCaptionText } from "./index.js";

const DEMO_FACT: Pick<
  FactRecord,
  | "headline_fact"
  | "key_points"
  | "entities"
  | "event_time"
  | "source_name"
  | "source_url"
  | "category"
> = {
  headline_fact: "政府宣布下月起分兩期發放新一輪消費券",
  key_points: [
    "政府宣布新一輪消費券計劃，總額3,000元。",
    "消費券將分兩期發放，第一期2,000元於下月中旬派發。",
    "合資格市民須於本月底前完成登記。",
    "適用範圍包括餐飲、零售及公共交通。",
  ],
  entities: ["消費券"],
  event_time: null,
  source_name: "政府新聞網",
  source_url: "https://www.news.gov.hk/example",
  category: "finance_livelihood",
};

async function main() {
  const demo = process.argv.includes("--demo");

  let fact: typeof DEMO_FACT | FactRecord;
  if (demo) {
    fact = DEMO_FACT;
  } else {
    const res = await query<FactRecord>(
      `SELECT id, headline_fact, key_points, entities, event_time,
              source_name, source_url, category
         FROM fact_records WHERE status = 'new'
        ORDER BY fetched_at ASC LIMIT 1`,
    );
    if (res.rows.length === 0) {
      console.log("No 'new' fact records in DB. Run `npm run ingest` first, or use --demo.");
      await closePool();
      return;
    }
    fact = res.rows[0];
  }

  console.log("Generating caption for:", fact.headline_fact, "\n");
  const caption = await generateCaption(fact);
  console.log(JSON.stringify(caption, null, 2));
  console.log("\n──────── assembled caption ────────\n");
  console.log(
    assembleCaptionText(caption, { name: fact.source_name, url: fact.source_url }),
  );
  if (!demo) await closePool();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
