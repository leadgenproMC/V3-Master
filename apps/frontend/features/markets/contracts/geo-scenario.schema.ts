import { z } from "zod";

export const demandLevelSchema = z.enum(["low", "medium", "high", "very_high"]);
export const scenarioTypeSchema = z.enum([
  "price_war",
  "competitor_entry",
  "international_expansion",
  "demand_change",
  "new_technology",
  "regulatory_change",
  "custom",
]);
export const scenarioStatusSchema = z.enum(["draft", "simulated", "archived"]);
export const confidenceLevelSchema = z.enum(["low", "medium", "high"]);

export type DemandLevel = z.infer<typeof demandLevelSchema>;
export type ScenarioType = z.infer<typeof scenarioTypeSchema>;
export type ScenarioStatus = z.infer<typeof scenarioStatusSchema>;
export type ConfidenceLevel = z.infer<typeof confidenceLevelSchema>;

export const marketGeoAnalysisSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  country: z.string().trim().min(1).max(100),
  region: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  sector: z.string().trim().min(1).max(160),
  demand_level: demandLevelSchema,
  competitor_count: z.number().int().min(0),
  avg_price_level: z.string().nullable().optional(),
  entry_barriers: z.string().nullable().optional(),
  expansion_potential: z.string().nullable().optional(),
  key_insights: z.array(z.unknown()).default([]),
  sources: z.array(z.unknown()).default([]),
  version: z.number().int().min(1),
  created_at: z.string(),
  updated_at: z.string(),
});

export type MarketGeoAnalysis = z.infer<typeof marketGeoAnalysisSchema>;

export const createGeoAnalysisInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  country: z.string().trim().min(1).max(100),
  region: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  sector: z.string().trim().min(1).max(160),
  demand_level: demandLevelSchema.default("medium"),
  competitor_count: z.number().int().min(0).default(0),
  avg_price_level: z.string().nullable().optional(),
  entry_barriers: z.string().nullable().optional(),
  expansion_potential: z.string().nullable().optional(),
  key_insights: z.array(z.unknown()).default([]),
  sources: z.array(z.unknown()).default([]),
});

export type CreateGeoAnalysisInput = z.infer<
  typeof createGeoAnalysisInputSchema
>;

export const updateGeoAnalysisInputSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  country: z.string().trim().min(1).max(100).optional(),
  region: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  sector: z.string().trim().min(1).max(160).optional(),
  demand_level: demandLevelSchema.optional(),
  competitor_count: z.number().int().min(0).optional(),
  avg_price_level: z.string().nullable().optional(),
  entry_barriers: z.string().nullable().optional(),
  expansion_potential: z.string().nullable().optional(),
  key_insights: z.array(z.unknown()).optional(),
  sources: z.array(z.unknown()).optional(),
});

export type UpdateGeoAnalysisInput = z.infer<
  typeof updateGeoAnalysisInputSchema
>;

export const marketScenarioSimulationSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().trim().min(1).max(300),
  scenario_type: scenarioTypeSchema,
  description: z.string().nullable().optional(),
  variables: z.record(z.string(), z.unknown()).default({}),
  hypothesis: z.string().nullable().optional(),
  possible_outcomes: z.array(z.unknown()).default([]),
  risks: z.array(z.unknown()).default([]),
  opportunities: z.array(z.unknown()).default([]),
  comparison_data: z.array(z.unknown()).default([]),
  confidence_level: confidenceLevelSchema.nullable().optional(),
  time_horizon: z.string().nullable().optional(),
  status: scenarioStatusSchema,
  version: z.number().int().min(1),
  created_at: z.string(),
  updated_at: z.string(),
});

export type MarketScenarioSimulation = z.infer<
  typeof marketScenarioSimulationSchema
>;

export const createScenarioInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().trim().min(1).max(300),
  scenario_type: scenarioTypeSchema,
  description: z.string().nullable().optional(),
  variables: z.record(z.string(), z.unknown()).default({}),
  hypothesis: z.string().nullable().optional(),
  possible_outcomes: z.array(z.unknown()).default([]),
  risks: z.array(z.unknown()).default([]),
  opportunities: z.array(z.unknown()).default([]),
  comparison_data: z.array(z.unknown()).default([]),
  confidence_level: confidenceLevelSchema.nullable().optional(),
  time_horizon: z.string().nullable().optional(),
  status: scenarioStatusSchema.default("draft"),
});

export type CreateScenarioInput = z.infer<typeof createScenarioInputSchema>;

export const updateScenarioInputSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().trim().min(1).max(300).optional(),
  scenario_type: scenarioTypeSchema.optional(),
  description: z.string().nullable().optional(),
  variables: z.record(z.string(), z.unknown()).optional(),
  hypothesis: z.string().nullable().optional(),
  possible_outcomes: z.array(z.unknown()).optional(),
  risks: z.array(z.unknown()).optional(),
  opportunities: z.array(z.unknown()).optional(),
  comparison_data: z.array(z.unknown()).optional(),
  confidence_level: confidenceLevelSchema.nullable().optional(),
  time_horizon: z.string().nullable().optional(),
  status: scenarioStatusSchema.optional(),
});

export type UpdateScenarioInput = z.infer<typeof updateScenarioInputSchema>;

export const geoAnalysisListSchema = z.array(marketGeoAnalysisSchema);
export type GeoAnalysisList = z.infer<typeof geoAnalysisListSchema>;

export const scenarioListSchema = z.array(marketScenarioSimulationSchema);
export type ScenarioList = z.infer<typeof scenarioListSchema>;

export const demandLevelLabels: Record<DemandLevel, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  very_high: "Muy alta",
};

export const scenarioTypeLabels: Record<ScenarioType, string> = {
  price_war: "Guerra de precios",
  competitor_entry: "Entrada de competidor",
  international_expansion: "Expansión internacional",
  demand_change: "Cambio de demanda",
  new_technology: "Nueva tecnología",
  regulatory_change: "Cambio regulatorio",
  custom: "Personalizado",
};

export const scenarioStatusLabels: Record<ScenarioStatus, string> = {
  draft: "Borrador",
  simulated: "Simulado",
  archived: "Archivado",
};
