import type {
  CampaignChannel,
} from "@/features/prospect-workspace/types/campaign.types";
import type {
  CampaignStatus,
} from "@/features/campaigns/types/campaign.types";
import {
  createCampaign as createCampaignRepository,
  getWorkspaceCampaigns,
  getCampaignById as getCampaignByIdRepository,
  updateCampaign as updateCampaignRepository,
  deleteCampaign as deleteCampaignRepository,
} from "@/core/repositories/campaigns.repository";
import { getWorkspaceCampaignStatuses } from "../repositories/campaign-status.repository";

import type {
  Campaign,
  CampaignMetrics,
  CampaignStatusSummary,
} from "../types/campaign.types";

import type {
  CampaignFlow,
} from "../types/campaign-flow.types";

import { CampaignFlowSchema } from "../validation/campaign-flow.schema";
import type { JsonObject } from "@/core/types/json.types";

interface CreateCampaignInput {
  id: string;
  workspaceId: string;
  userId: string;
  name: string;
  description?: string;
  audience?: string;
  channel: CampaignChannel;
  status?: string;
  flow?: CampaignFlow | null;
  createdAt: string;
}

interface UpdateCampaignInput {
  name?: string;
  description?: string;
  audience?: string;
  channel?: CampaignChannel;
  status?: string;
  flow?: CampaignFlow | null;
}

interface CampaignDatabaseRow {
  id: string;
  workspace_id: string;
  name: string;
  audience: Campaign["audience"];
  channel: string;
  status: string | null;
  created_at: string;
  updated_at: string | null;
  flow: unknown;
}

function serializeCampaignFlow(
  flow: CampaignFlow | null | undefined
): JsonObject | null | undefined {
  if (flow === undefined || flow === null) {
    return flow;
  }

  return JSON.parse(
    JSON.stringify({
      ...flow,
      createdAt: flow.createdAt.toISOString(),
      updatedAt: flow.updatedAt.toISOString(),
    })
  ) as JsonObject;
}

function mapCampaign(campaign: CampaignDatabaseRow): Campaign {
  const flow =
    campaign.flow == null
      ? null
      : (CampaignFlowSchema.parse(campaign.flow) as CampaignFlow);
  const firstEmailNode = flow?.nodes.find(
    (node) => node.type === "email"
  );

  return {
    id: campaign.id,
    workspaceId: campaign.workspace_id,
    name: campaign.name,
    subject: firstEmailNode?.config.subject,
    audience: campaign.audience,
    channel: campaign.channel as CampaignChannel,
    status: (campaign.status || "draft") as CampaignStatus,
    createdAt: campaign.created_at,
    updatedAt: campaign.updated_at ?? undefined,
    flow,
  };
}

export async function createCampaign(
  input: CreateCampaignInput
): Promise<Campaign> {
  const campaign = await createCampaignRepository({
    ...input,
    flow: serializeCampaignFlow(input.flow),
  });

  return mapCampaign(campaign);
}

export async function getCampaigns(
  workspaceId: string,
  userId: string
): Promise<Campaign[]> {
  try {
    const campaigns =
      await getWorkspaceCampaigns(workspaceId, userId);

    return campaigns.map(mapCampaign);
  } catch (error) {
    console.error(
      "Error fetching campaigns:",
      error
    );

    return [];
  }
}

export async function getCampaignStatusSummary(
  workspaceId: string,
  userId: string
): Promise<CampaignStatusSummary> {
  const campaignStatuses = await getWorkspaceCampaignStatuses(workspaceId, userId);
  const byStatus: Record<CampaignStatus, number> = {
    draft: 0,
    active: 0,
    completed: 0,
    scheduled: 0,
    paused: 0,
  };

  for (const campaignStatus of campaignStatuses) {
    const status = campaignStatus ?? "draft";
    switch (status) {
      case "draft":
      case "active":
      case "completed":
      case "scheduled":
      case "paused":
        byStatus[status] += 1;
        break;
      default:
        // Estados desconocidos se omiten del desglose pero se cuentan en el total
        break;
    }
  }

  return { total: campaignStatuses.length, byStatus };
}

export async function getCampaignById(
  workspaceId: string,
  campaignId: string,
  userId: string
): Promise<Campaign | null> {
  try {
    const campaign =
      await getCampaignByIdRepository(campaignId, workspaceId, userId);

    if (
      !campaign ||
      campaign.workspace_id !== workspaceId
    ) {
      return null;
    }

    return mapCampaign(campaign);
  } catch (error) {
    console.error(
      "Error fetching campaign:",
      error
    );

    return null;
  }
}

export async function updateCampaign(
  workspaceId: string,
  userId: string,
  campaignId: string,
  input: UpdateCampaignInput
): Promise<Campaign | null> {
  const campaign =
    await updateCampaignRepository(
      campaignId,
      workspaceId,
      userId,
      {
        ...input,
        flow: serializeCampaignFlow(input.flow),
      }
    );

  if (
    !campaign ||
    campaign.workspace_id !== workspaceId
  ) {
    return null;
  }

  return mapCampaign(campaign);
}

export async function deleteCampaign(
  workspaceId: string,
  userId: string,
  campaignId: string
): Promise<boolean> {
  return deleteCampaignRepository(campaignId, workspaceId, userId);
}

export async function getCampaignMetrics(
  workspaceId: string,
  userId: string
): Promise<CampaignMetrics> {
  const campaigns =
    await getCampaigns(workspaceId, userId);

  const totalActive =
    campaigns.filter(
      (campaign) =>
        campaign.status === "active"
    ).length;

  const totalCompleted =
    campaigns.filter(
      (campaign) =>
        campaign.status === "completed"
    ).length;

  const totalDraft =
    campaigns.filter(
      (campaign) =>
        campaign.status === "draft"
    ).length;

  return {
    totalActive,
    totalCompleted,
    totalDraft,
    averageResponseRate: 0,
    suggestedCampaigns:
      Math.max(
        0,
        8 - campaigns.length
      ),
  };
}
