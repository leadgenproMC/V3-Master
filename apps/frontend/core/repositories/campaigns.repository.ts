import type { CampaignChannel } from "@/features/prospect-workspace/types/campaign.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { JsonObject } from "@/core/types/json.types";

export interface CreateCampaignRepositoryInput {
  id: string;
  workspaceId: string;
  userId: string;
  name: string;
  description?: string;
  audience?: string;
  channel: CampaignChannel;
  status?: string;
  flow?: JsonObject | null;
  createdAt: string;
  updatedAt?: string;
}

export async function createCampaign(
  campaign: CreateCampaignRepositoryInput
) {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== campaign.userId) {
    throw new Error("UNAUTHENTICATED");
  }

  const {
    data,
    error,
  } = await supabase.rpc(
    "create_campaign_with_calendar_activity",
    {
      p_campaign_id: campaign.id,
      p_workspace_id: campaign.workspaceId,
      p_user_id: campaign.userId,
      p_name: campaign.name,
      p_description: campaign.description ?? null,
      p_audience: campaign.audience ?? null,
      p_channel: campaign.channel,
      p_flow: campaign.flow ?? null,
      p_created_at: campaign.createdAt,
    }
  );

  if (error) {
    throw error;
  }

  return data;
}

export async function getWorkspaceCampaigns(
  workspaceId: string,
  userId: string
) {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  const {
    data,
    error,
  } = await supabase
    .from("campaigns")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function getCampaignById(
  campaignId: string,
  userId: string
) {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  const {
    data,
    error,
  } = await supabase
    .from("campaigns")
    .select("*")
    .eq("id", campaignId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateCampaign(
  campaignId: string,
  workspaceId: string,
  userId: string,
  values: {
    name?: string;
    description?: string;
    audience?: string;
    channel?: CampaignChannel;
    status?: string;
    flow?: JsonObject | null;
    updated_at?: string;
  }
) {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  const { data, error } = await supabase.rpc(
    "update_campaign_with_calendar_activity",
    {
      p_campaign_id: campaignId,
      p_workspace_id: workspaceId,
      p_user_id: userId,
      p_values: values,
    }
  );

  if (error) {
    throw error;
  }

  return data;
}

export async function deleteCampaign(
  campaignId: string,
  workspaceId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  const { data, error } = await supabase.rpc(
    "delete_campaign_with_calendar_activity",
    {
      p_campaign_id: campaignId,
      p_workspace_id: workspaceId,
      p_user_id: userId,
    }
  );

  if (error) {
    throw error;
  }

  return data === true;
}
