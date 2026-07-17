/**
 * CLI test for Module 3: render a demo cover image (no DB needed).
 *
 *   npm run image
 *
 * Output: <IMAGE_OUTPUT_DIR>/demo.png
 */
import { renderCover, closeBrowser } from "./index.js";

async function main() {
  const file = await renderCover({
    draftId: "demo",
    headline: "【消費券｜派錢｜八月落袋】",
    category: "finance_livelihood",
    sourceName: "政府新聞網",
  });
  console.log(`Demo cover written: ${file} (in IMAGE_OUTPUT_DIR)`);
  await closeBrowser();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
