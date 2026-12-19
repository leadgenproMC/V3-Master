import { z } from "zod";

export const alertTypeSchema = z.enum([
  "competitor_change",
  "new_launch",
  "price_variation",
  "new_campaign",
  "market_entry",
  "emerging_trend",
  "opportunity",
  "threat",
]);

export const alertSeveritySchema = z.enum(["low", "medium", "high", "critical"]);

export type AlertType = z.infer<typeof alertTypeSchema>;
export type AlertSeverity = z.infer<typeof alertSeveritySchema>;

export const marketAlertSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().trim().min(1).max(300),
  description: z.string().nullable().optional(),
  alert_type: alertTypeSchema,
  severity: alertSeveritySchema,
  entity_type: z.string(),
  entity_id: z.string(),
  is_read: z.boolean(),
  is_acknowledged: z.boolean(),
  created_at: z.string(),
  acknowledged_at: z.string().nullable().optional(),
});

export type MarketAlert = z.infer<typeof marketAlertSchema>;

export const createAlertInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().trim().min(1).max(300),
  description: z.string().nullable().optional(),
  alert_type: alertTypeSchema.default("competitor_change"),
  severity: alertSeveritySchema.default("medium"),
  entity_type: z.string(),
  entity_id: z.string(),
});

export type CreateAlertInput = z.infer<typeof createAlertInputSchema>;

export const updateAlertInputSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().nullable().optional(),
  alert_type: alertTypeSchema.optional(),
  severity: alertSeveritySchema.optional(),
  is_read: z.boolean().optional(),
  is_acknowledged: z.boolean().optional(),
});

export type UpdateAlertInput = z.infer<typeof updateAlertInputSchema>;

export const dashboardPanelSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  description: z.string().nullable().optional(),
  layout: z.record(z.string(), z.unknown()).default({}),
  is_default: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type DashboardPanel = z.infer<typeof dashboardPanelSchema>;

export const createDashboardPanelInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  description: z.string().nullable().optional(),
  layout: z.record(z.string(), z.unknown()).default({}),
  is_default: z.boolean().default(false),
});

export type CreateDashboardPanelInput = z.infer<
  typeof createDashboardPanelInputSchema
>;

export const collaborationCommentSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  entity_type: z.string(),
  entity_id: z.string(),
  content: z.string().trim().min(1),
  parent_id: z.string().uuid().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type CollaborationComment = z.infer<typeof collaborationCommentSchema>;

export const createCollaborationCommentInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  entity_type: z.string(),
  entity_id: z.string(),
  content: z.string().trim().min(1),
  parent_id: z.string().uuid().nullable().optional(),
});

export type CreateCollaborationCommentInput = z.infer<
  typeof createCollaborationCommentInputSchema
>;

export const alertSeverityLabels: Record<AlertSeverity, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  critical: "Crítica",
};

export const alertTypeLabels: Record<AlertType, string> = {
  competitor_change: "Cambio de competidor",
  new_launch: "Nuevo lanzamiento",
  price_variation: "Variación de precios",
  new_campaign: "Nueva campaña",
  market_entry: "Entrada al mercado",
  emerging_trend: "Tendencia emergente",
  opportunity: "Oportunidad",
  threat: "Amenaza",
};

export const alertTypeColors: Record<AlertSeverity, string> = {
  low: "text-zinc-400 border-zinc-800/50",
  medium: "text-amber-300 border-amber-300/20",
  high: "text-orange-300 border-orange-300/20",
  critical: "text-rose-300 border-rose-300/20",
};
