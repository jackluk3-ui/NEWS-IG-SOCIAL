import type { Category } from "../config/sources.js";

/** A normalized factual news item, as stored in `fact_records`. */
export interface FactRecord {
  id: string;
  headline_fact: string;
  key_points: string[];
  entities: string[];
  event_time: string | null; // ISO timestamp
  source_name: string;
  source_url: string;
  category: Category;
  fetched_at: string;
  status: "new" | "drafted" | "skipped";
}

/** A raw item as returned by a fetcher adapter, before dedupe/insert. */
export interface RawItem {
  headline: string;
  summary: string;
  url: string;
  publishedAt: string | null;
  sourceName: string;
  category: Category;
}
