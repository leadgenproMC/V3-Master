import { z } from "zod";

export const dashboardStrategyResultSchema = z.object({
  summary: z.string().min(1).max(700),
  summary_evidence_keys: z.array(z.string()),
  priorities: z.array(z.object({
    title: z.string().min(1).max(120),
    rationale: z.string().min(1).max(500),
    next_action: z.string().min(1).max(300),
    horizon: z.enum(["now", "this_week", "monitor"]),
    evidence_keys: z.array(z.string()).min(1),
  }).strict()).max(5),
}).strict();

export const dashboardStrategyPersistedResultSchema = z.object({
  summary: z.string().min(1).max(700),
  summary_evidence_keys: z.array(z.string()),
  priorities: z.array(z.object({
    recommendation_id: z.string().uuid(),
    title: z.string().min(1).max(120),
    rationale: z.string().min(1).max(500),
    next_action: z.string().min(1).max(300),
    horizon: z.enum(["now", "this_week", "monitor"]),
    evidence_keys: z.array(z.string()).min(1),
    accepted_at: z.string().datetime().nullable(),
  }).strict()).max(5),
}).strict();

export const dashboardStrategyRequestSchema = z.object({
  workspaceId: z.string().uuid(),
  language: z.enum(["en", "es"]),
}).strict();

export const dashboardStrategyResponseSchema = z.object({
  ok: z.literal(true),
  strategy: dashboardStrategyPersistedResultSchema,
}).strict();

export const dashboardStrategyAcceptanceRequestSchema = z.object({
  workspaceId: z.string().uuid(),
  recommendationId: z.string().uuid(),
}).strict();

export const dashboardStrategyAcceptanceResponseSchema = z.object({
  ok: z.literal(true),
  recommendationId: z.string().uuid(),
  acceptedAt: z.string().datetime(),
}).strict();

export type DashboardStrategyResult = z.infer<typeof dashboardStrategyPersistedResultSchema>;
export type DashboardStrategyLanguage = z.infer<typeof dashboardStrategyRequestSchema>["language"];
