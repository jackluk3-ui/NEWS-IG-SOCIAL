import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import puppeteer, { type Browser } from "puppeteer";
import { env } from "../config/env.js";
import { renderCoverHtml, type CoverInput } from "./template.js";

let browser: Browser | undefined;

async function getBrowser(): Promise<Browser> {
  if (!browser || !browser.connected) {
    browser = await puppeteer.launch({
      headless: true,
      executablePath: env.puppeteerExecutablePath, // undefined → bundled Chrome
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
    });
  }
  return browser;
}

/**
 * Module 3: render a 1080×1350 cover PNG for a draft.
 * Returns the filename (relative to IMAGE_OUTPUT_DIR).
 */
export async function renderCover(
  input: CoverInput & { draftId: string },
): Promise<string> {
  const outDir = resolve(env.imageOutputDir);
  mkdirSync(outDir, { recursive: true });

  const filename = `${input.draftId}.png`;
  const outPath = join(outDir, filename);

  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 });
    await page.setContent(renderCoverHtml(input), { waitUntil: "load" });
    await page.screenshot({ path: outPath as `${string}.png`, type: "png" });
  } finally {
    await page.close();
  }

  console.log(`[image] rendered ${outPath}`);
  return filename;
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = undefined;
  }
}
