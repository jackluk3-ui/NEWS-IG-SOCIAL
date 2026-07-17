import { z } from "zod";

/** Structured caption output returned by Claude (schema-enforced). */
export const CaptionSchema = z.object({
  headline: z
    .string()
    .describe("【】-style headline with 3-4 punchy keywords, ≤20 chars total"),
  body: z
    .string()
    .describe(
      "4-6 short paragraphs, ONE fact per paragraph, separated by blank lines",
    ),
  cta: z.string().describe("One-line follow call-to-action mentioning the page handle"),
  hashtags: z
    .array(z.string())
    .describe("8-12 hashtags, each starting with #, no spaces"),
});

export type Caption = z.infer<typeof CaptionSchema>;
