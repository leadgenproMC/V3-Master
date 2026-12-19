import type { CampaignChannel } from "@/features/prospect-workspace/types/campaign.types";
import type { CampaignFlow } from "./campaign-flow.types";

export type CampaignStatus =
  "draft"
  | "active"
  | "completed"
  | "scheduled"
  | "paused";

export type CampaignAudience =
  | "all_leads"
  | "qualified_leads"
  | "custom";

export interface Campaign {
  id: string;
  workspaceId: string;
  name: string;
  subject?: string;
  html?: string;
  audience?: CampaignAudience;
  channel: CampaignChannel;
  status: CampaignStatus;
  createdAt: string;
  updatedAt?: string;
  flow?: CampaignFlow | null;
  responseRate?: number;
  sentCount?: number;
  openedCount?: number;
  clickedCount?: number;
  convertedCount?: number;
}

export interface CampaignMetrics {
  totalActive: number;
  totalCompleted: number;
  totalDraft: number;
  averageResponseRate: number;
  suggestedCampaigns: number;
}

export interface CampaignStatusSummary {
  total: number;
  byStatus: Record<CampaignStatus, number>;
}

export interface CampaignWithMetrics extends Campaign {
  metrics?: {
    responseRate: number;
    engagementRate: number;
    conversionRate: number;
  };
}





