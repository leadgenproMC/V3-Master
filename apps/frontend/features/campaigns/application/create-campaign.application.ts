import {
  createCampaign,
} from "../services/campaigns.service";

import type {
  CampaignChannel,
} from "@/features/prospect-workspace/types/campaign.types";
import type {
  Campaign,
} from "../types/campaign.types";

import type {
  CampaignFlow,
} from "../types/campaign-flow.types";

interface CreateCampaignApplicationInput {
  userId: string;
  name: string;
  description?: string;
  audience?: string;
  channel: CampaignChannel;
  flow?: CampaignFlow | null;
}

export async function createCampaignApplication(
  workspaceId: string,
  input: CreateCampaignApplicationInput
): Promise<Campaign> {
  const now = new Date().toISOString();

  return createCampaign({
    id: crypto.randomUUID(),
    workspaceId,
    userId: input.userId,
    name: input.name,
    description: input.description,
    audience: input.audience,
    channel: input.channel,
    status: "draft",
    flow: input.flow ?? null,
    createdAt: now,
  });
}





