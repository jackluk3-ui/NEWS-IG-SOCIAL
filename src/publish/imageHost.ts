import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { env } from "../config/env.js";

/**
 * The IG Graph API can only ingest images from a PUBLIC URL.
 * Two supported strategies (see .env.example):
 *   A) Supabase Storage — we upload the file to a public bucket here.
 *   B) IMAGE_PUBLIC_BASE_URL — you host IMAGE_OUTPUT_DIR yourself.
 */
export async function publicImageUrl(imageFile: string): Promise<string> {
  if (env.supabaseUrl && env.supabaseServiceRoleKey) {
    return uploadToSupabase(imageFile);
  }
  if (env.imagePublicBaseUrl) {
    return `${env.imagePublicBaseUrl.replace(/\/$/, "")}/${imageFile}`;
  }
  throw new Error(
    "No public image hosting configured. Set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY " +
      "(+ SUPABASE_STORAGE_BUCKET) or IMAGE_PUBLIC_BASE_URL in .env.",
  );
}

/** Upload via Supabase Storage REST API (no extra SDK dependency needed). */
async function uploadToSupabase(imageFile: string): Promise<string> {
  const base = env.supabaseUrl!.replace(/\/$/, "");
  const bucket = env.supabaseStorageBucket;
  const path = imageFile;
  const bytes = readFileSync(join(resolve(env.imageOutputDir), imageFile));

  const res = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.supabaseServiceRoleKey}`,
      "Content-Type": "image/png",
      "x-upsert": "true",
    },
    body: bytes,
  });
  if (!res.ok) {
    throw new Error(`Supabase upload failed (HTTP ${res.status}): ${await res.text()}`);
  }
  // Bucket must be PUBLIC (Storage → bucket → make public) for this URL to work.
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}
