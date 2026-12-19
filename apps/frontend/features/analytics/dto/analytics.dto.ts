import { z } from "zod";

export const analyticsInsightsQuerySchema = z.object({
  question: z.string().max(500).optional(),
  language: z.enum(["es", "en", "it"]).default("es"),
});

export type AnalyticsInsightsQueryInput = z.infer<
  typeof analyticsInsightsQuerySchema
>;

export function validateAnalyticsInsightsQuery(
  input: unknown
): AnalyticsInsightsQueryInput {
  return analyticsInsightsQuerySchema.parse(input);
}

export const analyticsOverviewQuerySchema = z.object({
  period: z
    .enum(["today", "thisWeek", "thisMonth", "lastMonth", "thisQuarter", "custom"])
    .optional()
    .default("thisWeek"),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type AnalyticsOverviewQueryInput = z.infer<
  typeof analyticsOverviewQuerySchema
>;

export function validateAnalyticsOverviewQuery(
  input: unknown
): AnalyticsOverviewQueryInput {
  return analyticsOverviewQuerySchema.parse(input);
}
