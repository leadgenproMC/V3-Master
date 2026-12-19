// ============================================================
// LeadGenPro V3 - Shared: Lead Constants
// Constants for lead domain
// ============================================================

export const CREDITS_PER_LEAD = 1;

export const MAX_LEADS_PER_REQUEST = 100;

export const MIN_LEADS_PER_REQUEST = 1;

export const DEFAULT_LEADS_PER_REQUEST = 10;

export const LEAD_QUALIFICATION_LABELS: Record<string, string> = {
  high: "Alta oportunidad",
  medium: "Oportunidad",
  low: "Baja oportunidad",
  pending: "Por revisar",
};

export const LEAD_STATUS_LABELS: Record<string, string> = {
  delivered: "Entregado",
  failed: "Fallido",
};
