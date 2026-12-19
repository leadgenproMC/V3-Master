import { getCampaignStatusSummary } from "../services/campaigns.service";

export function getCampaignStatusSummaryApplication(
  workspaceId: string,
  userId: string
) {
  return getCampaignStatusSummary(workspaceId, userId);
}
