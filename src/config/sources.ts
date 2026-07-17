/**
 * Source feed configuration — Module 1.
 *
 * ⚠️ LICENSING: only list sources you are licensed / permitted to use as a
 * factual basis for your own original writing. The pipeline never republishes
 * source text (the Claude prompt forbids reproducing source wording), but you
 * are responsible for the terms of each feed you ingest.
 *
 * Every draft stores + displays source_name and source_url for attribution.
 */

export type Category = "politics_society_intl" | "finance_livelihood" | "trending_deep";

export const CATEGORY_LABELS: Record<Category, string> = {
  politics_society_intl: "時政/社會/國際",
  finance_livelihood: "財經/民生",
  trending_deep: "熱話/深度",
};

/** Brand color band per category (used by the cover template). */
export const CATEGORY_COLORS: Record<Category, string> = {
  politics_society_intl: "#D6001C", // red
  finance_livelihood: "#F5A800", // amber
  trending_deep: "#7A1FA2", // purple
};

export interface RssSource {
  kind: "rss";
  /** Display name used in attribution, e.g. "政府新聞網" */
  name: string;
  /** RSS/Atom feed URL */
  url: string;
  category: Category;
  /** Set false to pause a source without deleting it */
  enabled: boolean;
}

export interface IgSource {
  kind: "ig";
  /** IG handle WITHOUT the @, e.g. "am730hk" */
  handle: string;
  /** Display name for attribution */
  name: string;
  category: Category;
  enabled: boolean;
}

export interface ApiSource {
  kind: "api";
  name: string;
  /**
   * Identifier of the API adapter in src/ingest/fetcher.ts.
   * Currently supported: "newsapi" (needs NEWSAPI_KEY in .env).
   */
  adapter: "newsapi";
  /** Adapter-specific query params */
  params: Record<string, string>;
  category: Category;
  enabled: boolean;
}

export type Source = RssSource | ApiSource | IgSource;

/**
 * TODO(you): replace these placeholders with your real licensed feeds.
 * The two RSS examples below are public-sector feeds that are generally
 * reusable with attribution — verify current terms yourself before going live.
 */
export const SOURCES: Source[] = [
  // ── IG 對標帳號（經官方 Business Discovery API 讀取，非爬取）────────
  // ⚠️ 需要 .env 已設定 IG_ACCESS_TOKEN + IG_BUSINESS_ACCOUNT_ID。
  // ⚠️ 只抽取事實作原創寫作依據；帖文出處(permalink)會儲存並顯示。
  { kind: "ig", handle: "orangenewshk", name: "橙新聞 IG", category: "politics_society_intl", enabled: true },
  { kind: "ig", handle: "am730hk", name: "am730 IG", category: "politics_society_intl", enabled: true },
  { kind: "ig", handle: "businessfocus.io", name: "BusinessFocus IG", category: "finance_livelihood", enabled: true },
  { kind: "ig", handle: "hket_news", name: "香港經濟日報 IG", category: "finance_livelihood", enabled: true },
  { kind: "ig", handle: "allinmedia_news", name: "AllIn Media IG", category: "trending_deep", enabled: true },

  {
    kind: "rss",
    // Example: HK Government news (news.gov.hk) — general news feed.
    // TODO(you): confirm terms + pick the topic feeds you want.
    name: "政府新聞網",
    url: "https://www.news.gov.hk/rss/news/rss_c_all.xml",
    category: "politics_society_intl",
    enabled: true,
  },
  {
    kind: "rss",
    // Example placeholder: Macau GCS (Government Information Bureau).
    // TODO(you): replace with the real feed URL from gcs.gov.mo.
    name: "澳門新聞局",
    url: "https://REPLACE-ME.gcs.gov.mo/rss/zh-hant.xml",
    category: "politics_society_intl",
    enabled: false,
  },
  {
    kind: "rss",
    // TODO(you): add your licensed financial news feed here.
    name: "（示例）財經來源",
    url: "https://REPLACE-ME.example.com/finance/rss.xml",
    category: "finance_livelihood",
    enabled: false,
  },
  {
    kind: "api",
    // Example API adapter: NewsAPI.org (requires NEWSAPI_KEY in .env).
    // NB: NewsAPI's free tier is for development only — check licensing.
    name: "NewsAPI（示例）",
    adapter: "newsapi",
    params: { q: "香港 OR 澳門", language: "zh", sortBy: "publishedAt" },
    category: "trending_deep",
    enabled: false,
  },
];
