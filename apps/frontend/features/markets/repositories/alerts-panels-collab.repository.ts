import {
  createSupabaseAdmin,
} from "@/lib/supabase/admin";

import type {
  MarketAlert,
  CreateAlertInput,
  UpdateAlertInput,
  DashboardPanel,
  CreateDashboardPanelInput,
  CollaborationComment,
  CreateCollaborationCommentInput,
} from "../contracts/alerts-panels-collaboration.schema";

export async function createAlertRepository(
  input: CreateAlertInput
): Promise<MarketAlert> {
  const supabase = createSupabaseAdmin();

  const { data, error } = await supabase
    .from("market_alerts")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "ALERT_CREATE_FAILED");
  }

  return data as MarketAlert;
}

export async function getAlertsRepository(
  workspaceId: string,
  unreadOnly: boolean = false
): Promise<MarketAlert[]> {
  const supabase = createSupabaseAdmin();

  let query = supabase
    .from("market_alerts")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (unreadOnly) {
    query = query.eq("is_read", false);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message ?? "ALERTS_FETCH_FAILED");
  }

  return (data ?? []) as MarketAlert[];
}

export async function markAlertReadRepository(
  id: string,
  workspaceId: string
): Promise<MarketAlert> {
  const supabase = createSupabaseAdmin();

  const { data, error } = await supabase
    .from("market_alerts")
    .update({ is_read: true })
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "ALERT_MARK_READ_FAILED");
  }

  return data as MarketAlert;
}

export async function createDashboardPanelRepository(
  input: CreateDashboardPanelInput
): Promise<DashboardPanel> {
  const supabase = createSupabaseAdmin();

  const { data, error } = await supabase
    .from("dashboard_panels")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "PANEL_CREATE_FAILED");
  }

  return data as DashboardPanel;
}

export async function getDashboardPanelsRepository(
  workspaceId: string
): Promise<DashboardPanel[]> {
  const supabase = createSupabaseAdmin();

  const { data, error } = await supabase
    .from("dashboard_panels")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message ?? "PANELS_FETCH_FAILED");
  }

  return (data ?? []) as DashboardPanel[];
}

export async function createCollaborationCommentRepository(
  input: CreateCollaborationCommentInput
): Promise<CollaborationComment> {
  const supabase = createSupabaseAdmin();

  const { data, error } = await supabase
    .from("collaboration_comments")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "COMMENT_CREATE_FAILED");
  }

  return data as CollaborationComment;
}

export async function getCollaborationCommentsRepository({
  entityType,
  entityId,
  workspaceId,
}: {
  entityType: string;
  entityId: string;
  workspaceId: string;
}): Promise<CollaborationComment[]> {
  const supabase = createSupabaseAdmin();

  const { data, error } = await supabase
    .from("collaboration_comments")
    .select("*")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message ?? "COMMENTS_FETCH_FAILED");
  }

  return (data ?? []) as CollaborationComment[];
}
