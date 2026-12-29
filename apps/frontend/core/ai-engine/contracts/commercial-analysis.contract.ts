export interface IntelligenceResult {
  priority: string;
  facts: string[];
  signals: string[];
  missing_data: string[];
  recommended_action: string;
  next_step: string;
}

export interface GenerationResult {
  summary: string;
  claim_refs: string[];
}

export interface CommercialAnalysisResult {
  intelligence: IntelligenceResult;
  generation: GenerationResult;
}

import { z } from "zod";

export const IntelligenceResultSchema = z.object({
  priority: z.string().min(1),
  facts: z.array(z.string()),
  signals: z.array(z.string()),
  missing_data: z.array(z.string()),
  recommended_action: z.string().min(1),
  next_step: z.string().min(1),
});

export const GenerationResultSchema = z.object({
  summary: z.string().min(1),
  claim_refs: z.array(z.string()),
});

export const CommercialAnalysisResultSchema = z.object({
  intelligence: IntelligenceResultSchema,
  generation: GenerationResultSchema,
}).strict();

export function validateCommercialAnalysisResult(
  result: unknown
): CommercialAnalysisResult {
  return CommercialAnalysisResultSchema.parse(result);
}
