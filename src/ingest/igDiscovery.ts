import { env } from "../config/env.js";
import type { IgSource } from "../config/sources.js";
import type { RawItem } from "./types.js";

const GRAPH = "https://graph.facebook.com/v21.0";

/**
 * Fetch the latest public posts of another IG BUSINESS/CREATOR account via
 * the OFFICIAL Business Discovery endpoint — no scraping, no login automation.
 *
 * Requirements:
 *  - .env: IG_ACCESS_TOKEN + IG_BUSINESS_ACCOUNT_ID (same as publishing)
 *  - token permissions: instagram_basic (business_discovery rides on it)
 *  - the target handle must be a Business/Creator account (news pages are)
 *
 * We only take the caption TEXT as a factual basis for original writing —
 * their images are never reused, and the permalink is stored as attribution.
 */
export async function fetchIgBusinessDiscovery(source: IgSource): Promise<RawItem[]> {
  const fields = `business_discovery.username(${source.handle}){media.limit(10){caption,permalink,timestamp}}`;
  const url =
    `${GRAPH}/${env.igBusinessAccountId}` +
    `?fields=${encodeURIComponent(fields)}` +
    `&access_token=${encodeURIComponent(env.igAccessToken)}`;

  const res = await fetch(url);
  const data = (await res.json()) as {
    business_discovery?: {
      media?: { data?: Array<{ caption?: string; permalink?: string; timestamp?: string }> };
    };
    error?: { message?: string };
  };
  if (!res.ok || data.error) {
    throw new Error(
      `Business Discovery failed for @${source.handle}: ${data.error?.message ?? `HTTP ${res.status}`}`,
    );
  }

  const media = data.business_discovery?.media?.data ?? [];
  const items: RawItem[] = [];
  for (const m of media) {
    if (!m.caption || !m.permalink) continue;
    const { headline, summary } = splitIgCaption(m.caption);
    if (!headline) continue;
    items.push({
      headline,
      summary,
      url: m.permalink,
      publishedAt: m.timestamp ?? null,
      sourceName: source.name,
      category: source.category,
    });
  }
  return items;
}

/**
 * IG captions usually lead with the headline, then body, then hashtags.
 * headline ← first non-empty line (hashtags stripped);
 * summary  ← the rest with hashtag/credit lines removed.
 */
export function splitIgCaption(caption: string): { headline: string; summary: string } {
  const lines = caption
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const contentLines = lines.filter((l) => {
    const stripped = l.replace(/#[^\s#]+/g, "").trim();
    return stripped.length > 0; // drop pure-hashtag lines
  });

  const headline = (contentLines[0] ?? "").replace(/#[^\s#]+/g, "").trim().slice(0, 100);
  const summary = contentLines
    .slice(1)
    .map((l) => l.replace(/#[^\s#]+/g, "").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);

  return { headline, summary };
}
