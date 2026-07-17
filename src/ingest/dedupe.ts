import { createHash } from "node:crypto";

/**
 * Stable dedupe hash for an incoming item.
 * Uses the canonical URL plus a normalized headline so the same story
 * re-served with tracking params or minor headline tweaks is still caught.
 */
export function dedupeHash(url: string, headline: string): string {
  const canonicalUrl = stripTracking(url);
  const normHeadline = headline
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[「」『』【】()（）\[\]!！?？.。,，;；:：'"]/g, "");
  return createHash("sha256")
    .update(`${canonicalUrl}::${normHeadline}`)
    .digest("hex");
}

function stripTracking(url: string): string {
  try {
    const u = new URL(url);
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|ref$)/i.test(key)) u.searchParams.delete(key);
    }
    u.hash = "";
    return u.toString();
  } catch {
    return url.trim();
  }
}
