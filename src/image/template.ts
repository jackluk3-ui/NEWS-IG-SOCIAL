/**
 * ✏️ COVER IMAGE TEMPLATE — Module 3.
 *
 * This is the ONLY file you need to edit to restyle covers.
 * It returns a full HTML document rendered at exactly 1080×1350 (IG portrait).
 *
 * Layout:
 *   • background image slot (photo or gradient placeholder)
 *   • dark scrim for contrast
 *   • big overlaid headline, split 3–5 chars per line, red/yellow/white
 *   • fixed logo position (top-left) — placeholder SVG for now
 *   • category color band at the bottom with the category label
 */

import { CATEGORY_COLORS, CATEGORY_LABELS, type Category } from "../config/sources.js";

export interface CoverInput {
  /** Headline text to overlay (usually the 【】keywords, brackets removed). */
  headline: string;
  category: Category;
  /** Optional background image as a URL or data: URI. Falls back to gradient. */
  backgroundImage?: string;
  /** Shown small at the bottom for attribution. */
  sourceName: string;
}

// ── Brand constants — edit freely ───────────────────────────────────────
const BRAND_LOGO_TEXT = "NEWS"; // TODO(you): replace placeholder logo below
const LINE_COLORS = ["#FFFFFF", "#FFD400", "#FF3B30"]; // white / yellow / red cycle
const FONT_STACK = `"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
// ─────────────────────────────────────────────────────────────────────────

/**
 * Split a headline into display lines of 3–5 characters (CJK-aware).
 * Existing separators (｜ / 、 spaces) are respected first.
 */
export function splitHeadline(headline: string): string[] {
  const clean = headline.replace(/[【】]/g, "").trim();
  const segments = clean.split(/[｜|、\s]+/).filter(Boolean);

  const lines: string[] = [];
  for (const seg of segments) {
    if (seg.length <= 5) {
      lines.push(seg);
    } else {
      for (let i = 0; i < seg.length; i += 4) lines.push(seg.slice(i, i + 4));
    }
  }
  return lines.slice(0, 5); // cap so it always fits
}

export function renderCoverHtml(input: CoverInput): string {
  const lines = splitHeadline(input.headline);
  const bandColor = CATEGORY_COLORS[input.category];
  const categoryLabel = CATEGORY_LABELS[input.category];

  const background = input.backgroundImage
    ? `url("${input.backgroundImage}") center / cover no-repeat`
    : `linear-gradient(160deg, #10151f 0%, #1d2b45 55%, #0c0f16 100%)`;

  const headlineHtml = lines
    .map(
      (line, i) =>
        `<div class="line" style="color:${LINE_COLORS[i % LINE_COLORS.length]}">${escapeHtml(line)}</div>`,
    )
    .join("\n");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1080px; height: 1350px; overflow: hidden; }
  body {
    font-family: ${FONT_STACK};
    position: relative;
    background: ${background};
  }
  /* dark scrim so text stays readable over any photo */
  .scrim {
    position: absolute; inset: 0;
    background: linear-gradient(180deg,
      rgba(0,0,0,.45) 0%, rgba(0,0,0,.15) 35%,
      rgba(0,0,0,.35) 70%, rgba(0,0,0,.75) 100%);
  }
  .logo {
    position: absolute; top: 48px; left: 48px;
    display: flex; align-items: center; gap: 18px; z-index: 3;
  }
  .logo .mark {
    width: 92px; height: 92px; border-radius: 22px;
    background: ${bandColor};
    display: flex; align-items: center; justify-content: center;
    color: #fff; font-weight: 900; font-size: 30px; letter-spacing: 1px;
    box-shadow: 0 6px 24px rgba(0,0,0,.45);
  }
  .headline {
    position: absolute; left: 64px; bottom: 250px; z-index: 2;
  }
  .headline .line {
    font-size: 150px; font-weight: 900; line-height: 1.16;
    letter-spacing: 4px;
    text-shadow: 0 6px 30px rgba(0,0,0,.85), 0 2px 6px rgba(0,0,0,.9);
  }
  .band {
    position: absolute; left: 0; right: 0; bottom: 0; height: 130px;
    background: ${bandColor}; z-index: 2;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 64px;
  }
  .band .category {
    color: #fff; font-size: 44px; font-weight: 800; letter-spacing: 2px;
  }
  .band .source {
    color: rgba(255,255,255,.85); font-size: 28px; font-weight: 500;
  }
</style>
</head>
<body>
  <div class="scrim"></div>
  <div class="logo">
    <!-- TODO(you): replace with <img src="..."> of your real logo -->
    <div class="mark">${escapeHtml(BRAND_LOGO_TEXT)}</div>
  </div>
  <div class="headline">
${headlineHtml}
  </div>
  <div class="band">
    <div class="category">${escapeHtml(categoryLabel)}</div>
    <div class="source">資料來源：${escapeHtml(input.sourceName)}</div>
  </div>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
