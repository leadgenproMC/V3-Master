import type { CampaignChannel } from "@/features/prospect-workspace/types/campaign.types";
import {
  updateCampaign as updateCampaignService,
} from "../services/campaigns.service";

import type { Campaign } from "../types/campaign.types";

import type {
  CampaignFlow,
} from "../types/campaign-flow.types";

interface UpdateCampaignApplicationInput {
  name?: string;
  description?: string;
  audience?: string;
  channel?: CampaignChannel;
  status?: string;
  flow?: CampaignFlow | null;
}

export async function updateCampaignApplication(
  workspaceId: string,
  userId: string,
  campaignId: string,
  input: UpdateCampaignApplicationInput
): Promise<Campaign | null> {
  return updateCampaignService(
    workspaceId,
    userId,
    campaignId,
    input
  );
}



