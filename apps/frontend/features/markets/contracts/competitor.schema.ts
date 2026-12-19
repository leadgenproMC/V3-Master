import { z } from "zod";

export const competitorSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  sector: z.string().trim().min(1).max(160),
  website: z.string().url().nullable().optional(),
  positioning: z.string().nullable().optional(),
  products_services: z.string().nullable().optional(),
  pricing: z.string().nullable().optional(),
  communication_strategy: z.string().nullable().optional(),
  strengths: z.string().nullable().optional(),
  weaknesses: z.string().nullable().optional(),
  differentiation: z.string().nullable().optional(),
  opportunities: z.string().nullable().optional(),
  threats: z.string().nullable().optional(),
  version: z.number().int().min(1),
  created_at: z.string(),
  updated_at: z.string(),
});

export type Competitor = z.infer<typeof competitorSchema>;

export const createCompetitorInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  sector: z.string().trim().min(1).max(160),
  website: z.string().url().nullable().optional(),
  positioning: z.string().nullable().optional(),
  products_services: z.string().nullable().optional(),
  pricing: z.string().nullable().optional(),
  communication_strategy: z.string().nullable().optional(),
  strengths: z.string().nullable().optional(),
  weaknesses: z.string().nullable().optional(),
  differentiation: z.string().nullable().optional(),
  opportunities: z.string().nullable().optional(),
  threats: z.string().nullable().optional(),
});

export type CreateCompetitorInput = z.infer<typeof createCompetitorInputSchema>;

export const updateCompetitorInputSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().trim().min(1).max(200).optional(),
  sector: z.string().trim().min(1).max(160).optional(),
  website: z.string().url().nullable().optional(),
  positioning: z.string().nullable().optional(),
  products_services: z.string().nullable().optional(),
  pricing: z.string().nullable().optional(),
  communication_strategy: z.string().nullable().optional(),
  strengths: z.string().nullable().optional(),
  weaknesses: z.string().nullable().optional(),
  differentiation: z.string().nullable().optional(),
  opportunities: z.string().nullable().optional(),
  threats: z.string().nullable().optional(),
});

export type UpdateCompetitorInput = z.infer<typeof updateCompetitorInputSchema>;

export const competitorListSchema = z.array(competitorSchema);
export type CompetitorList = z.infer<typeof competitorListSchema>;

export const competitorFields = [
  { key: "positioning", label: "Posicionamiento" },
  { key: "products_services", label: "Productos y servicios" },
  { key: "pricing", label: "Precios y condiciones comerciales" },
  { key: "communication_strategy", label: "Estrategia de comunicación" },
  { key: "strengths", label: "Fortalezas" },
  { key: "weaknesses", label: "Debilidades" },
  { key: "differentiation", label: "Diferenciación competitiva" },
  { key: "opportunities", label: "Oportunidades" },
  { key: "threats", label: "Amenazas" },
] as const;
