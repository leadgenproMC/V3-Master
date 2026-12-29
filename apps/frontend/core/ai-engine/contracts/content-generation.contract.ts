export type ContentGenerationChannel =
  | "email"
  | "whatsapp"
  | "social";

export interface GeneratedContent {
  channel: ContentGenerationChannel;
  subject: string;
  body: string;
  content: string;
  rationale: string;
}

import { z } from "zod";

export const contentGenerationChannelSchema = z.enum([
  "email",
  "whatsapp",
  "social",
]);

export const GeneratedContentSchema = z.object({
  channel: contentGenerationChannelSchema,
  subject: z.string().min(1),
  body: z.string().min(1),
  content: z.string().min(1),
  rationale: z.string().min(1),
}).strict();

export function validateGeneratedContent(
  result: unknown
): GeneratedContent {
  return GeneratedContentSchema.parse(result);
}