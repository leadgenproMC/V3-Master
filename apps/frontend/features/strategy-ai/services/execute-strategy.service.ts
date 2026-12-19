import { buildProspectEvidence } from "@/core/ai-engine/services/build-prospect-evidence.service";
import type {
  StrategyOption as EngineStrategyOption,
} from "@/core/ai-engine/contracts/strategy.contract";
import { getProspectWorkspaceService } from "@/features/prospect-workspace/services/get-prospect-workspace.service";

import type {
  PersistableStrategyOption,
  StrategyResult,
} from "../contracts/strategy-ai.contract";
import { createStrategyResult } from "../repositories/strategy-results.repository";
import { buildStrategyContext } from "./build-strategy-context.service";
import { generateStrategy } from "./generate-strategy.service";
import { runProspectAnalysis } from "./run-prospect-analysis.service";

const PROSPECT_EVIDENCE_SOURCE = "prospect_lead";

export interface ExecuteStrategyServiceInput {
  workspaceId: string;
  prospectWorkspaceId: string;
  userId: string;
  userInput?: string;
}

function toPersistableOption(
  option: EngineStrategyOption
): PersistableStrategyOption {
  return {
    id: crypto.randomUUID(),
    channel: option.channel,
    objective: option.objective,
    rationale: option.rationale,
    claimRefs: option.claim_refs,
    reasoningRefs: option.reasoning_refs,
    proposedNextAction: option.proposed_next_action,
    valueProposition: option.value_proposition,
  };
}

/**
 * Resolves the canonical prospect context inside the workspace.
 *
 * `workspaceId` comes exclusively from `getServerContext()` and
 * `prospectWorkspaceId` is validated against it. `leadId` is derived from
 * `lead_workspaces` (never provided by the client).
 */
async function loadProspectWorkspace(
  workspaceId: string,
  prospectWorkspaceId: string,
  userId: string
) {
  try {
    return await getProspectWorkspaceService(
      workspaceId,
      prospectWorkspaceId,
      userId
    );
  } catch {
    throw new Error("PROSPECT_WORKSPACE_NOT_FOUND");
  }
}

/**
 * Server-side flow:
 * Prospect Workspace -> Prospect Analysis -> StrategyContext -> Strategy AI
 * -> StrategyResult -> StrategyOption -> persistence.
 *
 * Every run creates a brand new immutable StrategyResult.
 */
export async function executeStrategyService(
  input: ExecuteStrategyServiceInput
): Promise<StrategyResult> {
  const prospectWorkspace = await loadProspectWorkspace(
    input.workspaceId,
    input.prospectWorkspaceId,
    input.userId
  );

  const evidence = buildProspectEvidence(
    {
      companyName: prospectWorkspace.prospect.companyName,
      niche: prospectWorkspace.prospect.niche,
      location: prospectWorkspace.prospect.location,
      website: prospectWorkspace.prospect.website,
      email: prospectWorkspace.prospect.email,
      phone: prospectWorkspace.prospect.phone,
      qualification: prospectWorkspace.prospect.qualification,
    },
    PROSPECT_EVIDENCE_SOURCE
  );

  const analysis = await runProspectAnalysis({
    workspaceId: input.workspaceId,
    prospectId: prospectWorkspace.prospectId,
    evidence,
  });

  const strategyContext = buildStrategyContext({
    prospectId: prospectWorkspace.prospectId,
    analysis,
    userInput: input.userInput,
  });

  const generated = await generateStrategy({
    workspaceId: input.workspaceId,
    context: strategyContext,
  });

  return createStrategyResult({
    id: crypto.randomUUID(),
    userId: input.userId,
    workspaceId: input.workspaceId,
    prospectWorkspaceId: prospectWorkspace.id,
    leadId: prospectWorkspace.prospectId,
    nextQuestions: generated.next_questions,
    unknowns: generated.unknowns,
    options: generated.options.map(toPersistableOption),
  });
}
