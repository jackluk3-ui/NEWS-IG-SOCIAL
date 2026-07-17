import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { env } from "../config/env.js";
import { CATEGORY_LABELS, type Category } from "../config/sources.js";
import type { FactRecord } from "../ingest/types.js";
import { SYSTEM_PROMPT, buildUserMessage } from "./prompt.js";
import { CaptionSchema, type Caption } from "./types.js";

const MODEL = "claude-opus-4-8";

let client: Anthropic | undefined;
function getClient(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: env.anthropicApiKey });
  return client;
}

/**
 * Module 2: generate branded IG caption copy from a fact record.
 * Output is schema-validated JSON — no manual parsing needed.
 */
export async function generateCaption(
  fact: Pick<
    FactRecord,
    "headline_fact" | "key_points" | "entities" | "event_time" | "source_name" | "category"
  >,
): Promise<Caption> {
  const response = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 4096,
    thinking: { type: "adaptive" },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: buildUserMessage({
          headlineFact: fact.headline_fact,
          keyPoints: fact.key_points,
          entities: fact.entities,
          eventTime: fact.event_time,
          sourceName: fact.source_name,
          categoryLabel: CATEGORY_LABELS[fact.category as Category] ?? fact.category,
        }),
      },
    ],
    output_config: { format: zodOutputFormat(CaptionSchema) },
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined to generate a caption for this item.");
  }
  const caption = response.parsed_output;
  if (!caption) {
    throw new Error("Caption generation returned no parsable output.");
  }
  return caption;
}

/**
 * Assemble the final IG caption text from the structured parts.
 * Source attribution is ALWAYS appended.
 */
export function assembleCaptionText(
  caption: Caption,
  source: { name: string; url: string },
): string {
  return [
    caption.headline,
    "",
    caption.body,
    "",
    caption.cta,
    "",
    `資料來源：${source.name}`,
    source.url,
    "",
    caption.hashtags.join(" "),
  ].join("\n");
}
