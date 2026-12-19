import { z } from "zod";

export const marketResearchObjectiveSchema = z.enum([
  "competitive-landscape",
  "market-opportunities",
  "market-trends",
]);

export const marketResearchStatusSchema = z.enum([
  "queued",
  "running",
  "partial",
  "completed",
  "failed",
  "cancelled",
]);


export type MarketResearchStatus = z.infer<typeof marketResearchStatusSchema>;

export const startMarketResearchSchema = z.object({
  query: z.string().trim().min(8).max(1200),
  sector: z.string().trim().min(1).max(160),
  geography: z.string().trim().min(1).max(160),
  objective: marketResearchObjectiveSchema,
  idempotencyKey: z.string().uuid(),
}).strict();

export const marketResearchRowSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  idempotency_key: z.string(),
  query: z.string(),
  sector: z.string(),
  geography: z.string(),
  objective: marketResearchObjectiveSchema,
  status: marketResearchStatusSchema,
  provider: z.string().nullable(),
  result: z.record(z.string(), z.unknown()).nullable(),
  credits_used: z.number().int().min(0).max(1),
  error_code: z.string().nullable(),
  created_at: z.string(),
  completed_at: z.string().nullable(),
  normalization_version: z.number().int(),
  request_fingerprint: z.string().nullable(),
  attempt_count: z.number().int(),
  available_at: z.string(),
  lease_owner: z.string().nullable(),
  lease_expires_at: z.string().nullable(),
  fencing_token: z.number().int(),
  checkpoint: z.record(z.string(), z.unknown()).nullable(),
  started_at: z.string().nullable(),
  cancelled_at: z.string().nullable(),
}).strict();

export const marketResearchViewSchema = marketResearchRowSchema.pick({
  id: true,
  workspace_id: true,
  user_id: true,
  query: true,
  sector: true,
  geography: true,
  objective: true,
  status: true,
  result: true,
  credits_used: true,
  error_code: true,
  created_at: true,
  completed_at: true,
  started_at: true,
  cancelled_at: true,
});

export const marketResearchSummarySchema = marketResearchRowSchema.pick({
  id: true,
  objective: true,
  status: true,
  created_at: true,
});

export const verificationStatusSchema = z.enum([
  "verificada",
  "corroborada",
  "parcialmente_respaldada",
  "no_verificada",
  "contradictoria",
]);

export type VerificationStatus = z.infer<typeof verificationStatusSchema>;

export const marketResearchSourceSchema = z.object({
  id: z.string().uuid(),
  research_id: z.string().uuid(),
  source_url: z.string().url(),
  title: z.string(),
  publisher: z.string().nullable(),
  source_type: z.enum(["web", "report", "dataset", "other"]),
  published_at: z.string().nullable(),
  excerpt: z.string().nullable(),
  retrieved_at: z.string(),
  verification_status: verificationStatusSchema.default("no_verificada"),
}).strict();

export const marketAnalysisResultSchema = z.object({
  executive_summary: z.string(),
  market_definition: z.string(),
  findings: z.array(z.object({
    claim: z.string().min(1),
    evidence: z.array(z.object({
      source_url: z.string().url(),
      quote: z.string().min(24),
    }).strict()).min(1),
  }).strict()).default([]),
  competitor_archetypes: z.array(z.string()),
  opportunities: z.array(z.string()),
  risks: z.array(z.string()),
  trends_to_validate: z.array(z.string()),
  assumptions: z.array(z.string()),
  questions_to_validate: z.array(z.string()),
}).strict();

export const marketResearchResponseSchema = z.object({
  ok: z.literal(true),
  research: marketResearchViewSchema,
  sources: z.array(marketResearchSourceSchema).optional(),
  created: z.boolean().optional(),
}).strict();

export const createMarketResearchRpcResponseSchema = z.object({
  created: z.boolean(),
  research: marketResearchRowSchema,
}).strict();

export const marketResearchesResponseSchema = z.object({
  ok: z.literal(true),
  researches: z.array(marketResearchViewSchema),
  nextOffset: z.number().int().nonnegative().nullable(),
}).strict();

export const marketResearchDetailResponseSchema = z.object({
  ok: z.literal(true),
  research: marketResearchViewSchema,
  sources: z.array(marketResearchSourceSchema),
}).strict();

export type StartMarketResearchInput = z.infer<typeof startMarketResearchSchema>;
export type MarketResearchRecord = z.infer<typeof marketResearchRowSchema>;
export type MarketResearchView = z.infer<typeof marketResearchViewSchema>;
export type MarketResearchSummary = z.infer<typeof marketResearchSummarySchema>;
export type MarketResearchSource = z.infer<typeof marketResearchSourceSchema>;
