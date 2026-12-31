import { createSupabaseServerClient } from "@/lib/supabase/server";

import type {
  CreateStrategyResultInput,
  PersistableStrategyOption,
  SelectedStrategyOption,
  StrategyOption,
  StrategyResult,
} from "../contracts/strategy-ai.contract";
import {
  databaseSelectedStrategyOptionSchema,
  databaseStrategyOptionListSchema,
  databaseStrategyResultListSchema,
} from "../contracts/strategy-ai.schema";

function mapOption(
  option: {
    id: string;
    strategy_result_id: string;
    channel: "email" | "whatsapp" | "social";
    objective: string;
    rationale: string;
    claim_refs: string[];
    reasoning_refs: string[];
    proposed_next_action: string;
    value_proposition: string;
    created_at: string;
  }
): StrategyOption {
  return {
    id: option.id,
    strategyResultId: option.strategy_result_id,
    channel: option.channel,
    objective: option.objective,
    rationale: option.rationale,
    claimRefs: option.claim_refs,
    reasoningRefs: option.reasoning_refs,
    proposedNextAction: option.proposed_next_action,
    valueProposition: option.value_proposition,
    createdAt: option.created_at,
  };
}

function mapResult(
  result: {
    id: string;
    workspace_id: string;
    prospect_workspace_id: string;
    lead_id: string;
    next_questions: string[];
    unknowns: string[];
    created_at: string;
  },
  options: StrategyOption[]
): StrategyResult {
  return {
    id: result.id,
    workspaceId: result.workspace_id,
    prospectWorkspaceId: result.prospect_workspace_id,
    leadId: result.lead_id,
    options,
    nextQuestions: result.next_questions,
    unknowns: result.unknowns,
    createdAt: result.created_at,
  };
}

function toDatabaseOption(option: PersistableStrategyOption) {
  return {
    id: option.id,
    channel: option.channel,
    objective: option.objective,
    rationale: option.rationale,
    claim_refs: option.claimRefs,
    reasoning_refs: option.reasoningRefs,
    proposed_next_action: option.proposedNextAction,
    value_proposition: option.valueProposition,
  };
}

export async function createStrategyResult(
  input: CreateStrategyResultInput
): Promise<StrategyResult> {
  const supabase = await createSupabaseServerClient();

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
    "create_strategy_result_with_options",
    {
      p_id: input.id,
      p_workspace_id: input.workspaceId,
      p_prospect_workspace_id: input.prospectWorkspaceId,
      p_lead_id: input.leadId,
      p_next_questions: input.nextQuestions,
      p_unknowns: input.unknowns,
      p_options: input.options.map(toDatabaseOption),
    }
  );

  if (error) {
    throw error;
  }

  const [result] = databaseStrategyResultListSchema.parse([data]);
  const options = await getStrategyOptions(input.id);

  return mapResult(result, options);
}

export async function getStrategyResultById(
  workspaceId: string,
  userId: string,
  strategyResultId: string
): Promise<StrategyResult | null> {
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
    .from("strategy_results")
    .select("*")
    .eq("id", strategyResultId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  const [result] = databaseStrategyResultListSchema.parse([data]);
  const options = await getStrategyOptions(strategyResultId);

  return mapResult(result, options);
}

export async function getStrategyOptions(
  strategyResultId: string
): Promise<StrategyOption[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("strategy_options")
    .select("*")
    .eq("strategy_result_id", strategyResultId)
    .order("created_at", { ascending: true });

  if (error) {
    throw error;
  }

  return databaseStrategyOptionListSchema
    .parse(data ?? [])
    .map(mapOption);
}

export async function getSelectedStrategyOption(
  strategyResultId: string
): Promise<SelectedStrategyOption | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("selected_strategy_options")
    .select("*")
    .eq("strategy_result_id", strategyResultId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  const selection = databaseSelectedStrategyOptionSchema.parse(data);

  return {
    strategyResultId: selection.strategy_result_id,
    strategyOptionId: selection.strategy_option_id,
    selectedAt: selection.selected_at,
  };
}

export async function selectStrategyOption(
  workspaceId: string,
  userId: string,
  strategyResultId: string,
  strategyOptionId: string
): Promise<SelectedStrategyOption> {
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

  const { data, error } = await supabase.rpc(
    "accept_strategy_option_with_calendar_activity",
    {
      p_workspace_id: workspaceId,
      p_user_id: userId,
      p_strategy_result_id: strategyResultId,
      p_strategy_option_id: strategyOptionId,
    }
  );

  if (error) {
    throw error;
  }

  const [selection] = databaseSelectedStrategyOptionSchema.array().parse([data]);

  return {
    strategyResultId: selection.strategy_result_id,
    strategyOptionId: selection.strategy_option_id,
    selectedAt: selection.selected_at,
  };
}
