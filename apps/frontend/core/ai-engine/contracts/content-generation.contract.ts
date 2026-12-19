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