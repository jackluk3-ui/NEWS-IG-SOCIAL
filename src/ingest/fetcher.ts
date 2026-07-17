import Parser from "rss-parser";
import { env } from "../config/env.js";
import type { ApiSource, RssSource, Source } from "../config/sources.js";
import { fetchIgBusinessDiscovery } from "./igDiscovery.js";
import type { RawItem } from "./types.js";

const rss = new Parser({ timeout: 20_000 });

/** Fetch raw items from one configured source. Errors are caught by caller. */
export async function fetchSource(source: Source): Promise<RawItem[]> {
  if (source.kind === "rss") return fetchRss(source);
  if (source.kind === "ig") return fetchIgBusinessDiscovery(source);
  switch (source.adapter) {
    case "newsapi":
      return fetchNewsApi(source);
    default:
      throw new Error(`Unknown API adapter: ${(source as ApiSource).adapter}`);
  }
}

async function fetchRss(source: RssSource): Promise<RawItem[]> {
  const feed = await rss.parseURL(source.url);
  const items: RawItem[] = [];
  for (const item of feed.items ?? []) {
    if (!item.title || !item.link) continue;
    items.push({
      headline: item.title.trim(),
      summary: (item.contentSnippet ?? item.content ?? "").trim().slice(0, 2000),
      url: item.link.trim(),
      publishedAt: item.isoDate ?? item.pubDate ?? null,
      sourceName: source.name,
      category: source.category,
    });
  }
  return items;
}

async function fetchNewsApi(source: ApiSource): Promise<RawItem[]> {
  const key = env.newsApiKey;
  if (!key) {
    throw new Error("NEWSAPI_KEY is not set but a newsapi source is enabled");
  }
  const params = new URLSearchParams({ ...source.params, apiKey: key });
  const res = await fetch(`https://newsapi.org/v2/everything?${params}`);
  if (!res.ok) {
    throw new Error(`NewsAPI HTTP ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    articles?: Array<{
      title?: string;
      description?: string;
      url?: string;
      publishedAt?: string;
      source?: { name?: string };
    }>;
  };
  return (data.articles ?? [])
    .filter((a) => a.title && a.url)
    .map((a) => ({
      headline: a.title!.trim(),
      summary: (a.description ?? "").trim().slice(0, 2000),
      url: a.url!.trim(),
      publishedAt: a.publishedAt ?? null,
      // Attribute the underlying outlet, not the aggregator
      sourceName: a.source?.name ?? source.name,
      category: source.category,
    }));
}

/**
 * Turn a raw item into fact-record fields.
 * key_points: sentences from the feed summary (facts only, no full article).
 * entities: a light heuristic — quoted names & bracketed terms; Claude sees
 * the key points anyway, so this is supplementary metadata.
 */
export function extractFacts(item: RawItem): {
  key_points: string[];
  entities: string[];
} {
  const sentences = item.summary
    .split(/(?<=[。！？.!?])\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6)
    .slice(0, 6);

  const entitySet = new Set<string>();
  for (const m of item.headline.matchAll(/[「『]([^」』]{1,12})[」』]/g)) {
    entitySet.add(m[1]);
  }
  for (const m of item.summary.matchAll(/[「『]([^」』]{1,12})[」』]/g)) {
    entitySet.add(m[1]);
  }

  return {
    key_points: sentences.length > 0 ? sentences : [item.headline],
    entities: [...entitySet].slice(0, 10),
  };
}
