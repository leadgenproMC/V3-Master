import { z } from "zod";

export interface AnalyticsInsightItem {
  title: string;
  detail: string;
  evidence_keys: string[];
}

export interface AnalyticsInsightsResult {
  summary: string;
  findings: AnalyticsInsightItem[];
  recommendations: AnalyticsInsightItem[];
}

export const analyticsInsightItemSchema = z.object({
  title: z.string().min(1),
  detail: z.string().min(1),
  evidence_keys: z.array(z.string()),
});

export const AnalyticsInsightsResultSchema = z.object({
  summary: z.string().min(1),
  findings: z.array(analyticsInsightItemSchema),
  recommendations: z.array(analyticsInsightItemSchema),
}).strict();

export function validateAnalyticsInsightsResult(
  result: unknown
): AnalyticsInsightsResult {
  return AnalyticsInsightsResultSchema.parse(result);
}
