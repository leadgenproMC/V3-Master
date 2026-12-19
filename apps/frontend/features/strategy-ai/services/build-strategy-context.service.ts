import type {
  ProspectAnalysisResult,
} from "@/core/ai-engine/contracts/prospect-analysis.contract";

import type {
  StrategyEngineContext,
} from "../contracts/strategy-ai.contract";

export interface BuildStrategyContextInput {
  prospectId: string;
  analysis: ProspectAnalysisResult;
  userInput?: string;
}

/**
 * Builds the server-side `StrategyContext` consumed by the Strategy AI engine.
 *
 * `conversation` is deliberately not set so it stays undefined.
 */
export function buildStrategyContext(
  input: BuildStrategyContextInput
): StrategyEngineContext {
  return {
    prospect_id: input.prospectId,
    evidence: input.analysis.evidence,
    claims: input.analysis.claims,
    findings: input.analysis.findings,
    user_input: input.userInput ?? "",
  };
}
