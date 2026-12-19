import { createSupabaseAdmin } from "@/lib/supabase/admin";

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

export async function createEmailCampaign(
  campaign: CreateEmailCampaignRepositoryInput
) {
  const { data, error } = await createSupabaseAdmin().rpc(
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
  workspaceId: string
) {
  const {
    data,
    error,
  } = await createSupabaseAdmin()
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
  campaignId: string
) {
  const {
    data,
    error,
  } = await createSupabaseAdmin()
    .from("email_campaigns")
    .select("*")
    .eq("id", campaignId)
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
  }
) {
  const { data, error } = await createSupabaseAdmin().rpc(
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
  userId: string
): Promise<boolean> {
  const { data, error } = await createSupabaseAdmin().rpc(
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
  campaignId: string
) {
  const { data, error } = await createSupabaseAdmin()
    .from("email_campaigns")
    .select("*")
    .eq("campaign_id", campaignId)
    .maybeSingle();

  if (error) throw error;

  return data;
}
