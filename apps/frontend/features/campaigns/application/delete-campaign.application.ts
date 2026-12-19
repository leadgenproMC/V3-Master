import {
  deleteCampaign as deleteCampaignService,
} from "../services/campaigns.service";

export async function deleteCampaignApplication(
  workspaceId: string,
  userId: string,
  campaignId: string
): Promise<boolean> {
  return deleteCampaignService(
    workspaceId,
    userId,
    campaignId
  );
}
