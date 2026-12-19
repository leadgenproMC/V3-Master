import { getCampaigns, getCampaignById, getCampaignMetrics } from "../services/campaigns.service";
import type { Campaign, CampaignMetrics } from "../types/campaign.types";

export async function getCampaignsApplication(
  workspaceId: string,
  userId: string
): Promise<Campaign[]> {
  try {
    const campaigns = await getCampaigns(workspaceId, userId);
    return campaigns;
  } catch (error) {
    console.error("Error in getCampaignsApplication:", error);
    return [];
  }
}

export async function getCampaignByIdApplication(
  workspaceId: string,
  campaignId: string,
  userId: string
): Promise<Campaign | null> {
  try {
    const campaign = await getCampaignById(workspaceId, campaignId, userId);
    return campaign;
  } catch (error) {
    console.error("Error in getCampaignByIdApplication:", error);
    return null;
  }
}

export async function getCampaignMetricsApplication(
  workspaceId: string,
  userId: string
): Promise<CampaignMetrics> {
  try {
    const metrics = await getCampaignMetrics(workspaceId, userId);
    return metrics;
  } catch (error) {
    console.error("Error in getCampaignMetricsApplication:", error);
    return {
      totalActive: 0,
      totalCompleted: 0,
      totalDraft: 0,
      averageResponseRate: 0,
      suggestedCampaigns: 0,
    };
  }
}
