import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import type { ServerSupabaseClient } from "@/lib/supabase/server";

export interface CreateEmailCampaignRepositoryInput {
  id: string;
  workspaceId: string;
  userId: string;
  campaignId?: string;
  name: string;
  subject?: string;
  html?: string;
  audience?: string;
  status?: string;
  createdAt: string;
}

async function validateWorkspaceMembership(
  supabase: ServerSupabaseClient,
  workspaceId: string,
  userId: string,
): Promise<void> {
  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }
}

export async function createEmailCampaign(
  campaign: CreateEmailCampaignRepositoryInput,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, campaign.workspaceId, campaign.userId);

  const { data, error } = await client.rpc(
    "create_email_campaign_with_calendar_activity",
    {
      p_email_campaign_id: campaign.id,
      p_workspace_id: campaign.workspaceId,
      p_user_id: campaign.userId,
      p_campaign_id: campaign.campaignId ?? null,
      p_name: campaign.name,
      p_subject: campaign.subject ?? "",
      p_html: campaign.html ?? "",
      p_audience: campaign.audience ?? null,
      p_status: campaign.status ?? "draft",
      p_created_at: campaign.createdAt,
    }
  );

  if (error) {
    throw error;
  }

  return data;
}

export async function getWorkspaceEmailCampaigns(
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("email_campaigns")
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

export async function getEmailCampaignById(
  campaignId: string,
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("email_campaigns")
    .select("*")
    .eq("id", campaignId)
    .eq("workspace_id", workspaceId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateEmailCampaign(
  campaignId: string,
  workspaceId: string,
  userId: string,
  values: {
    name?: string;
    subject?: string;
    html?: string;
    audience?: string;
    status?: string;
  },
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const { data, error } = await client.rpc(
    "update_email_campaign_with_calendar_activity",
    {
      p_email_campaign_id: campaignId,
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

export async function deleteEmailCampaign(
  campaignId: string,
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
): Promise<boolean> {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const { data, error } = await client.rpc(
    "delete_email_campaign_with_calendar_activity",
    {
      p_email_campaign_id: campaignId,
      p_workspace_id: workspaceId,
      p_user_id: userId,
    }
  );

  if (error) {
    throw error;
  }

  return data === true;
}

export async function getEmailCampaignByCampaignId(
  campaignId: string,
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseServerClient());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const { data, error } = await client
    .from("email_campaigns")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) throw error;

  return data;
}
