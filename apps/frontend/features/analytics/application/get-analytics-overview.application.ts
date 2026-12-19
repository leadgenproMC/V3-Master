import type { AnalyticsOverview } from "../types/analytics.types";
import type { LeadMetrics } from "@/features/lead-finder/types/lead-metrics.types";
import type { Campaign, CampaignStatus } from "@/features/campaigns/types/campaign.types";

interface GetAnalyticsOverviewInput {
  workspaceId: string;
  leadMetrics: LeadMetrics | null;
  campaigns: Campaign[] | null;
}

export async function getAnalyticsOverviewApplication({
  workspaceId,
  leadMetrics,
  campaigns,
}: GetAnalyticsOverviewInput): Promise<AnalyticsOverview> {
  const campaignStatuses: CampaignStatus[] = [
    "active",
    "draft",
    "completed",
    "scheduled",
    "paused",
  ];

  const campaignCounts = Object.fromEntries(
    campaignStatuses.map((status) => [status, 0])
  ) as Record<CampaignStatus, number>;

  if (campaigns) {
    for (const campaign of campaigns) {
      campaignCounts[campaign.status] += 1;
    }
  }

  return {
    leadActivity: {
      total: leadMetrics?.total ?? 0,
      today: leadMetrics?.today ?? 0,
      thisWeek: leadMetrics?.thisWeek ?? 0,
      thisMonth: leadMetrics?.thisMonth ?? 0,
    },
    funnel: { ...(leadMetrics?.byStatus ?? { new: 0, contacted: 0, qualified: 0, won: 0, lost: 0 }) },
    campaigns: {
      total: campaigns?.length ?? 0,
      byStatus: campaignCounts,
    },
    conversionToWonPercent:
      (leadMetrics?.total ?? 0) > 0
        ? Math.round(((leadMetrics?.byStatus.won ?? 0) / (leadMetrics?.total ?? 0)) * 1000) / 10
        : null,
    engagementTrackingAvailable: false,
  };
}