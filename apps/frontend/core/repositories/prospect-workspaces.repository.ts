import {
  createSupabaseAdmin,
} from "@/lib/supabase/admin";

import type { ServerSupabaseClient } from "@/lib/supabase/server";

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
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }
}

export async function createProspectWorkspace(
  workspaceId: string,
  leadId: string,
  userId: string,
) {
  const supabase = await createSupabaseAdmin();

  await validateWorkspaceMembership(supabase, workspaceId, userId);

  const {
    data,
    error,
  } = await supabase
    .from("lead_workspaces")
    .upsert(
      {
        workspace_id: workspaceId,
        lead_id: leadId,
        status: "active",
      },
      {
        onConflict: "workspace_id,lead_id",
      }
    )
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;

}

export async function getActiveProspectWorkspace(
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseAdmin());
  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("lead_workspaces")
    .select(`
      *,
      prospect_leads (
        id,
        company_name,
        niche,
        location,
        website,
        email,
        phone,
        qualification,
        status
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function getProspectWorkspace(
  workspaceId: string,
  prospectWorkspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
) {
  const client = supabase ?? (await createSupabaseAdmin());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("lead_workspaces")
    .select(`
      *,
      prospect_leads (
        id,
        company_name,
        niche,
        location,
        website,
        email,
        phone,
        qualification,
        status
      )
    `)
    .eq("id", prospectWorkspaceId)
    .eq("workspace_id", workspaceId)
    .single();

  if (error) {
    throw error;
  }

  return data;

}

export async function getActiveProspectWorkspaceCount(
  workspaceId: string,
  userId: string,
  supabase?: ServerSupabaseClient
): Promise<number> {
  const client = supabase ?? (await createSupabaseAdmin());

  await validateWorkspaceMembership(client, workspaceId, userId);

  const {
    data,
    error,
  } = await client
    .from("lead_workspaces")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  if (error) {
    throw error;
  }

  return (data ?? []).length;
}
