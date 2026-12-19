import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  MarketGeoAnalysis,
  CreateGeoAnalysisInput,
  UpdateGeoAnalysisInput,
  MarketScenarioSimulation,
  CreateScenarioInput,
  UpdateScenarioInput,
} from "../contracts/geo-scenario.schema";

export async function createGeoAnalysisRepository(
  input: CreateGeoAnalysisInput,
  userId: string,
): Promise<MarketGeoAnalysis> {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", input.workspace_id)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const {
    data,
    error,
  } = await supabase
    .from("market_geo_analysis")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "GEO_ANALYSIS_CREATE_FAILED");
  }

  return data as MarketGeoAnalysis;
}

export async function getGeoAnalysesRepository(
  workspaceId: string,
  userId: string,
): Promise<MarketGeoAnalysis[]> {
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
    .from("market_geo_analysis")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message ?? "GEO_ANALYSES_FETCH_FAILED");
  }

  return (data ?? []) as MarketGeoAnalysis[];
}

export async function getGeoAnalysisByIdRepository(
  id: string,
  workspaceId: string,
  userId: string,
): Promise<MarketGeoAnalysis | null> {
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

  const { data, error } = await supabase
    .from("market_geo_analysis")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message ?? "GEO_ANALYSIS_FETCH_FAILED");
  }

  return (data ?? null) as MarketGeoAnalysis | null;
}

export async function updateGeoAnalysisRepository(
  input: UpdateGeoAnalysisInput,
  userId: string,
): Promise<MarketGeoAnalysis> {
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
    .eq("workspace_id", input.workspace_id)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { id, workspace_id, user_id, ...fields } = input;

  const { data, error } = await supabase
    .from("market_geo_analysis")
    .update(fields)
    .eq("id", id)
    .eq("workspace_id", workspace_id)
    .eq("user_id", user_id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as MarketGeoAnalysis;
}

export async function deleteGeoAnalysisRepository(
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

  const { data, error } = await supabase
    .from("market_geo_analysis")
    .delete()
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data === true;
}

export async function createScenarioRepository(
  input: CreateScenarioInput,
): Promise<MarketScenarioSimulation> {
  const supabase = await createSupabaseServerClient();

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
    .from("market_scenario_simulations")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "SCENARIO_CREATE_FAILED");
  }

  return data as MarketScenarioSimulation;
}

export async function getScenariosRepository(
  workspaceId: string,
  userId: string,
): Promise<MarketScenarioSimulation[]> {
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

  const {
    data,
    error,
  } = await supabase
    .from("market_scenario_simulations")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as MarketScenarioSimulation[];
}
