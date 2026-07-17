/**
 * Long-running scheduler — starts everything on cron:
 *   • pipeline (ingest + draft) at 06:30 and 16:30 HKT daily
 *   • publish worker check every minute (slots: 08:00 / 12:30 / 20:00)
 *
 *   npm run cron
 */
import cron from "node-cron";
import { env } from "./config/env.js";
import { runPipeline } from "./pipeline.js";
import { publishDueDrafts } from "./publish/index.js";

const TZ = env.timezone;

console.log(`[cron] starting (timezone: ${TZ})`);

cron.schedule(
  "30 6,16 * * *",
  () => {
    console.log("[cron] pipeline run");
    runPipeline().catch((err) => console.error("[cron] pipeline failed:", err));
  },
  { timezone: TZ },
);

cron.schedule("* * * * *", () => {
  publishDueDrafts().catch((err) => console.error("[cron] publish tick failed:", err));
});

console.log("[cron] jobs registered — pipeline 06:30/16:30, publisher every minute");
