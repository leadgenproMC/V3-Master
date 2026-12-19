import type { CampaignStatus } from "@/features/campaigns/types/campaign.types";

export type AnalyticsPeriod = "today" | "thisWeek" | "thisMonth" | "lastMonth" | "thisQuarter" | "custom";

export interface AnalyticsPeriodRange {
  label: string;
  value: AnalyticsPeriod;
  from?: string;
  to?: string;
}

export const analyticsPeriods: AnalyticsPeriodRange[] = [
  { label: "Hoy", value: "today" },
  { label: "7 días", value: "thisWeek" },
  { label: "30 días", value: "thisMonth" },
  { label: "Mes anterior", value: "lastMonth" },
  { label: "Trimestre", value: "thisQuarter" },
];

export interface FunnelStage {
  key: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
  conversionRate?: number | null;
  dropOffRate?: number | null;
}

export interface FunnelData {
  stages: FunnelStage[];
  total: number;
  conversionRate: number | null;
  averageStageDuration?: number | null;
}

export interface MetricDefinition {
  id: string;
  name: string;
  description: string;
  owner: string;
  formula: string;
  unit: string;
  dimensions: string[];
  updateFrequency: string;
  dataSources: string[];
  version: string;
  effectiveFrom: string;
  rulesForIncompleteData: string;
}

export interface MetricResult {
  id: string;
  metricId: string;
  value: number | null;
  unit: string;
  period: AnalyticsPeriod;
  from?: string;
  to?: string;
  dimensions: Record<string, string>;
  calculatedAt: string;
  confidenceLevel?: "confirmada" | "probable" | "hipotesis";
  source: string;
  evidence: string[];
  isComplete: boolean;
}

export interface Prediction {
  id: string;
  type: "conversion" | "leads" | "sales" | "campaign_performance" | "timing";
  horizon: string;
  generatedAt: string;
  modelId: string;
  modelVersion: string;
  dataUsed: string[];
  assumptions: string[];
  confidenceLevel: number;
  predictionInterval: { min: number; max: number };
  limitations: string[];
  nextUpdateAt: string;
  value: number | null;
  unit: string;
}

export interface Report {
  id: string;
  title: string;
  type: "business_performance" | "lead_performance" | "prospect_performance" | "marketing_strategy" | "campaign_performance" | "channel_performance" | "engagement" | "conversion_funnel" | "sales_performance" | "roi_cost" | "predictive_intelligence" | "ai_optimization";
  status: "draft" | "generating" | "ready" | "failed";
  generatedAt?: string;
  generatedBy: string;
  workspaceId: string;
  period: AnalyticsPeriod;
  dimensions: Record<string, string>;
  data: Record<string, unknown>;
  downloadUrl?: string;
  isComplete: boolean;
}

export interface Recommendation {
  id: string;
  title: string;
  description: string;
  problem: string;
  evidence: string[];
  impactEstimate: string;
  confidenceLevel: "confirmada" | "probable" | "hipotesis";
  priority: "alta" | "media" | "baja";
  action: string;
  risks: string[];
  dependencies: string[];
  measureResult: string;
  status: "pendiente" | "aprobada" | "en_ejecucion" | "completada" | "rechazada";
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsInsight {
  id: string;
  type: "descriptive" | "diagnostic" | "predictive" | "prescriptive";
  title: string;
  detail: string;
  evidence_keys: string[];
  severity: "baja" | "media" | "alta";
  actionable: boolean;
}

export interface AnalyticsInsightsResult {
  summary: string;
  findings: AnalyticsInsight[];
  recommendations: AnalyticsInsight[];
  generatedAt: string;
  modelId: string;
  modelVersion: string;
  dataLimitations: string[];
}

export interface ChannelPerformance {
  id: string;
  channel: "email" | "whatsapp" | "social" | "linkedin" | "calls" | "forms";
  volume: number;
  deliveries: number;
  responses: number;
  interactions: number;
  conversions: number;
  responseTime?: number | null;
  cost?: number | null;
  deliveryRate?: number | null;
  relativePerformance: number;
}

export interface ConversionFunnel {
  id: string;
  name: string;
  stages: FunnelStage[];
  conversionRate: number | null;
  dropOffPoints: Array<{ stage: string; dropOffRate: number }>;
  averageDuration?: number | null;
  configurable: boolean;
}

export interface AnalyticsOverview {
  leadActivity: {
    total: number;
    today: number;
    thisWeek: number;
    thisMonth: number;
  };
  funnel: {
    new: number;
    contacted: number;
    qualified: number;
    won: number;
    lost: number;
  };
  campaigns: {
    total: number;
    byStatus: Record<CampaignStatus, number>;
  };
  conversionToWonPercent: number | null;
  engagementTrackingAvailable: boolean;
  period: AnalyticsPeriod;
  generatedAt: string;
  dataCompleteness: {
    leads: boolean;
    campaigns: boolean;
    engagement: boolean;
    financial: boolean;
  };
}

export interface AnalyticsDashboardData {
  overview: AnalyticsOverview;
  funnel: FunnelData;
  channels: ChannelPerformance[];
  insights: AnalyticsInsightsResult | null;
  period: AnalyticsPeriod;
}
