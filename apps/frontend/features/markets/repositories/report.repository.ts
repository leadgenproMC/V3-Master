import { createSupabaseServerClient } from "@/lib/supabase/server";

import type {
  MarketIntelligenceReport,
  CreateReportInput,
  UpdateReportInput,
} from "../contracts/report.schema";

export async function createReportRepository(
  input: CreateReportInput,
  userId: string
): Promise<MarketIntelligenceReport> {
  const supabase = await createSupabaseServerClient();

  // Validar membresía en el workspace
  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.user_id)
    .eq("workspace_id", input.workspace_id)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("market_intelligence_reports")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "REPORT_CREATE_FAILED");
  }

  return data as MarketIntelligenceReport;
}

export async function getReportsRepository(
  workspaceId: string,
  userId: string
): Promise<MarketIntelligenceReport[]> {
  const supabase = await createSupabaseServerClient();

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

  const { data, error } = await supabase
    .from("market_intelligence_reports")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message ?? "REPORTS_FETCH_FAILED");
  }

  return (data ?? []) as MarketIntelligenceReport[];
}

export async function getReportByIdRepository(
  id: string,
  workspaceId: string,
  userId: string
): Promise<MarketIntelligenceReport | null> {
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
    .from("market_intelligence_reports")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message ?? "REPORT_FETCH_FAILED");
  }

  return (data ?? null) as MarketIntelligenceReport | null;
}

export async function updateReportRepository(
  input: UpdateReportInput
): Promise<MarketIntelligenceReport> {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== input.user_id) {
    throw new Error("UNAUTHENTICATED");
  }

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.user_id)
    .eq("workspace_id", input.workspace_id)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const {
    data,
    error,
  } = await supabase
    .from("market_intelligence_reports")
    .update(input)
    .eq("id", input.id)
    .eq("workspace_id", input.workspace_id)
    .eq("user_id", input.user_id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as MarketIntelligenceReport;
}

export async function deleteReportRepository(
  id: string,
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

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

  const { error } = await supabase
    .from("market_intelligence_reports")
    .delete()
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }

  return true;
}
