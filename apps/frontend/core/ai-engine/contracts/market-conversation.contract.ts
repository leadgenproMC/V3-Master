import { z } from "zod";

export interface MarketConversationSource {
  source_url: string;
  title: string;
  excerpt: string;
}

export interface MarketConversationResult {
  answer: string;
  sources: MarketConversationSource[];
}

export const marketConversationSourceSchema = z.object({
  source_url: z.string().min(1),
  title: z.string().min(1),
  excerpt: z.string().min(1),
});

export const MarketConversationResultSchema = z.object({
  answer: z.string(),
  sources: z.array(marketConversationSourceSchema),
}).strict();

export function validateMarketConversationResult(
  result: unknown
): MarketConversationResult {
  return MarketConversationResultSchema.parse(result);
}
