import { z } from "zod";

export const reportTypeSchema = z.enum([
  "market",
  "sector",
  "competition",
  "products_prices",
  "opportunities_threats",
  "strategic",
  "comparative_historical",
]);

export const reportModalitySchema = z.enum([
  "scheduled",
  "on_demand",
  "ai_suggested",
]);

export const reportStatusSchema = z.enum([
  "draft",
  "generated",
  "published",
  "archived",
]);

export type ReportType = z.infer<typeof reportTypeSchema>;
export type ReportModality = z.infer<typeof reportModalitySchema>;
export type ReportStatus = z.infer<typeof reportStatusSchema>;

export const marketIntelligenceReportSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().trim().min(1).max(300),
  description: z.string().nullable().optional(),
  report_type: reportTypeSchema,
  modality: reportModalitySchema,
  status: reportStatusSchema,
  source_research_id: z.string().uuid().nullable().optional(),
  content: z.record(z.string(), z.unknown()).default({}),
  executive_summary: z.string().nullable().optional(),
  findings: z.array(z.unknown()).default([]),
  sources: z.array(z.unknown()).default([]),
  conclusions: z.string().nullable().optional(),
  recommendations: z.string().nullable().optional(),
  version: z.number().int().min(1),
  created_at: z.string(),
  updated_at: z.string(),
  published_at: z.string().nullable().optional(),
});

export type MarketIntelligenceReport = z.infer<
  typeof marketIntelligenceReportSchema
>;

export const createReportInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().trim().min(1).max(300),
  description: z.string().nullable().optional(),
  report_type: reportTypeSchema.default("market"),
  modality: reportModalitySchema.default("on_demand"),
  status: reportStatusSchema.default("draft"),
  source_research_id: z.string().uuid().nullable().optional(),
  content: z.record(z.string(), z.unknown()).default({}),
  executive_summary: z.string().nullable().optional(),
  findings: z.array(z.unknown()).default([]),
  sources: z.array(z.unknown()).default([]),
  conclusions: z.string().nullable().optional(),
  recommendations: z.string().nullable().optional(),
});

export type CreateReportInput = z.infer<typeof createReportInputSchema>;

export const updateReportInputSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().nullable().optional(),
  report_type: reportTypeSchema.optional(),
  modality: reportModalitySchema.optional(),
  status: reportStatusSchema.optional(),
  source_research_id: z.string().uuid().nullable().optional(),
  content: z.record(z.string(), z.unknown()).optional(),
  executive_summary: z.string().nullable().optional(),
  findings: z.array(z.unknown()).optional(),
  sources: z.array(z.unknown()).optional(),
  conclusions: z.string().nullable().optional(),
  recommendations: z.string().nullable().optional(),
});

export type UpdateReportInput = z.infer<typeof updateReportInputSchema>;

export const reportListSchema = z.array(marketIntelligenceReportSchema);
export type ReportList = z.infer<typeof reportListSchema>;

export const reportTypes = [
  { value: "market", label: "Informe de mercado" },
  { value: "sector", label: "Informe sectorial" },
  { value: "competition", label: "Informe de competencia" },
  { value: "products_prices", label: "Informe de productos y precios" },
  { value: "opportunities_threats", label: "Informe de oportunidades y amenazas" },
  { value: "strategic", label: "Informe estratégico" },
  { value: "comparative_historical", label: "Informe comparativo histórico" },
] as const;

export const reportModalities = [
  { value: "on_demand", label: "Bajo demanda" },
  { value: "scheduled", label: "Programado" },
  { value: "ai_suggested", label: "Sugerido por IA" },
] as const;

export const reportStatusLabels: Record<ReportStatus, string> = {
  draft: "Borrador",
  generated: "Generado",
  published: "Publicado",
  archived: "Archivado",
};
