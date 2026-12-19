import type { CampaignStatus } from "@/features/campaigns/types/campaign.types";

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
  engagementTrackingAvailable: false;
}