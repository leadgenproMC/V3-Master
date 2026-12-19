import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { z } from "zod";
import {
  createMarketResearchRpcResponseSchema,
  marketResearchRowSchema,
  marketResearchSourceSchema,
  marketResearchSummarySchema,
  marketResearchViewSchema,
  type MarketResearchRecord,
  type MarketResearchView,
  type MarketResearchSummary,
} from "../contracts/market-research.schema";
import type { ReturnTypeOfNormalizeMarketResearch } from "../types/market-research.types";

function toMarketResearchView(record: MarketResearchRecord): MarketResearchView {
  return marketResearchViewSchema.parse({
    id: record.id,
    workspace_id: record.workspace_id,
    user_id: record.user_id,
    query: record.query,
    sector: record.sector,
    geography: record.geography,
    objective: record.objective,
    result: record.result,
    credits_used: record.credits_used,
    error_code: record.error_code,
    created_at: record.created_at,
    completed_at: record.completed_at,
    started_at: record.started_at,
    cancelled_at: record.cancelled_at,
  });
}

export async function createMarketResearchRequest(input: {
  workspaceId: string;
  userId: string;
  idempotencyKey: string;
  normalized: ReturnTypeOfNormalizeMarketResearch;
}): Promise<{ created: boolean; research: MarketResearchView }> {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.userId)
    .eq("workspace_id", input.workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase.rpc(
    "create_market_research_request",
    {
      p_workspace_id: input.workspaceId,
      p_user_id: input.userId,
      p_idempotency_key: input.idempotencyKey,
      p_query: input.normalized.query,
      p_sector: input.normalized.sector,
      p_geography: input.normalized.geography,
      p_objective: input.normalized.objective,
      p_normalization_version: input.normalized.normalizationVersion,
      p_request_fingerprint: input.normalized.fingerprint,
    },
  );

  if (error) {
    throw new Error(error.message);
  }
  const parsed = createMarketResearchRpcResponseSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error("MARKET_RESEARCH_RESPONSE_INVALID");
  }
  return {
    created: parsed.data.created,
    research: toMarketResearchView(parsed.data.research),
  };
}

export async function listMarketResearches(
  workspaceId: string,
  userId: string,
  offset: number,
): Promise<{ researches: MarketResearchView[]; nextOffset: number | null }> {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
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
    .from("market_researches")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .range(offset, offset + 50);

  if (error) {
    throw error;
  }
  const page = marketResearchRowSchema.array().parse(data ?? []);
  const hasMore = page.length > 50;
  return {
    researches: hasMore ? page.slice(0, 50) : page,
    nextOffset: hasMore ? offset + 50 : null,
  };
}

export async function listRecentMarketResearchSummaries(
  workspaceId: string,
  userId: string,
): Promise<{ researches: MarketResearchSummary[]; hasMore: boolean }> {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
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
    .from("market_researches")
    .select("id, objective, status, created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(0, 5);

  if (error) {
    throw error;
  }

  const page = marketResearchSummarySchema.array().parse(data ?? []);
  return {
    researches: page.slice(0, 5),
    hasMore: page.length > 5,
  };
}

export async function getMarketResearch(
  workspaceId: string,
  researchId: string,
  userId: string,
): Promise<{ research: MarketResearchView; sources: z.infer<typeof marketResearchSourceSchema>[] } | null> {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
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

  const researchResponse = await supabase
    .from("market_researches")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("id", researchId)
    .maybeSingle();
  if (researchResponse.error) {
    throw researchResponse.error;
  }
  if (!researchResponse.data) {
    return null;
  }

  const sourcesResponse = await supabase
    .from("market_research_sources")
    .select("*")
    .eq("research_id", researchId)
    .order("retrieved_at", { ascending: false });
  if (sourcesResponse.error) {
    throw sourcesResponse.error;
  }

  return {
    research: toMarketResearchView(marketResearchRowSchema.parse(researchResponse.data)),
    sources: marketResearchSourceSchema.array().parse(sourcesResponse.data ?? []),
  };
}

export async function cancelMarketResearch(input: {
  researchId: string;
  workspaceId: string;
  userId: string;
}): Promise<MarketResearchView> {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.userId)
    .eq("workspace_id", input.workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase.rpc(
    "cancel_market_research",
    {
      p_research_id: input.researchId,
      p_workspace_id: input.workspaceId,
      p_user_id: input.userId,
    },
  );
  if (error) {
    throw new Error(error.message);
  }
  return toMarketResearchView(marketResearchRowSchema.parse(data));
}

export async function retryMarketResearchCompletion(input: {
  researchId: string;
  workspaceId: string;
  userId: string;
}): Promise<MarketResearchView> {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.userId)
    .eq("workspace_id", input.workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase.rpc(
    "retry_market_research_completion",
    {
      p_research_id: input.researchId,
      p_workspace_id: input.workspaceId,
      p_user_id: input.userId,
    },
  );
  if (error) {
    throw new Error(error.message);
  }
  return toMarketResearchView(marketResearchRowSchema.parse(data));
}

export async function finalizeMarketResearch(input: {
  researchId: string;
  workspaceId: string;
  userId: string;
  provider: string;
  result: Record<string, unknown>;
  sources: Array<{
    source_url: string;
    title: string;
    publisher?: string | null;
    source_type?: string;
    published_at?: string | null;
  }>;
}): Promise<MarketResearchView> {
  const supabase = await createSupabaseServerClient();

  // Verificar membresía en el workspace
  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.userId)
    .eq("workspace_id", input.workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase.rpc(
    "finalize_market_research",
    {
      p_research_id: input.researchId,
      p_user_id: input.userId,
      p_provider: input.provider,
      p_result: input.result,
      p_sources: input.sources,
    },
  );

  if (error) {
    throw new Error(error.message);
  }

  return toMarketResearchView(marketResearchRowSchema.parse(data));
}
