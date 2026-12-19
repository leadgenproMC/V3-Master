import { z } from "zod";

export interface DiscoverySpecification {
  criteria: Record<string, string>;
}

export interface DiscoverySignal {
  id: string;
  value: string;
}

export interface DiscoveryAnalysisResult {
  interpretation: string;
  proposed_specification: DiscoverySpecification;
  signals: DiscoverySignal[];
  assumptions: string[];
  missing_information: string[];
  questions: string[];
}

export const DiscoveryAnalysisResultSchema = z.object({
  interpretation: z.string(),
  proposed_specification: z.object({
    criteria: z.record(z.string(), z.string()),
  }),
  signals: z.array(
    z.object({
      id: z.string(),
      value: z.string(),
    })
  ),
  assumptions: z.array(z.string()),
  missing_information: z.array(z.string()),
  questions: z.array(z.string()),
}).strict();

export function validateDiscoveryAnalysisResult(
  result: unknown
): DiscoveryAnalysisResult {
  return DiscoveryAnalysisResultSchema.parse(result);
}
