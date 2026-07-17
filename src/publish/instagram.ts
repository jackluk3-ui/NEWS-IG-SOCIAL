import { env } from "../config/env.js";

const GRAPH = "https://graph.facebook.com/v21.0";

interface GraphError {
  error?: { message?: string; type?: string; code?: number };
}

/**
 * Official Instagram Graph API two-step publish flow:
 *   1. POST /{ig-user-id}/media          → media container
 *   2. POST /{ig-user-id}/media_publish  → publish the container
 * Requires an IG Business/Creator account linked to a Facebook Page and a
 * token with instagram_basic + instagram_content_publish.
 */
export async function publishToInstagram(params: {
  imageUrl: string;
  caption: string;
}): Promise<{ mediaId: string }> {
  const igUserId = env.igBusinessAccountId;
  const token = env.igAccessToken;

  // Step 1 — create the media container
  const createRes = await fetch(`${GRAPH}/${igUserId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image_url: params.imageUrl,
      caption: params.caption,
      access_token: token,
    }),
  });
  const createData = (await createRes.json()) as { id?: string } & GraphError;
  if (!createRes.ok || !createData.id) {
    throw new Error(
      `IG container creation failed: ${createData.error?.message ?? `HTTP ${createRes.status}`}`,
    );
  }
  const containerId = createData.id;

  // Wait for the container to finish processing (IG fetches the image async)
  await waitForContainer(containerId, token);

  // Step 2 — publish the container
  const publishRes = await fetch(`${GRAPH}/${igUserId}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creation_id: containerId, access_token: token }),
  });
  const publishData = (await publishRes.json()) as { id?: string } & GraphError;
  if (!publishRes.ok || !publishData.id) {
    throw new Error(
      `IG publish failed: ${publishData.error?.message ?? `HTTP ${publishRes.status}`}`,
    );
  }

  return { mediaId: publishData.id };
}

/** Poll container status until FINISHED (or fail after ~60s). */
async function waitForContainer(containerId: string, token: string): Promise<void> {
  for (let i = 0; i < 12; i++) {
    const res = await fetch(
      `${GRAPH}/${containerId}?fields=status_code&access_token=${encodeURIComponent(token)}`,
    );
    const data = (await res.json()) as { status_code?: string } & GraphError;
    if (data.status_code === "FINISHED") return;
    if (data.status_code === "ERROR") {
      throw new Error(`IG container processing errored: ${data.error?.message ?? "unknown"}`);
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error("IG container did not finish processing within 60s");
}
