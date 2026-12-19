import type {
  StrategyResult as EngineStrategyResult,
} from "@/core/ai-engine/contracts/strategy.contract";
import type {
  ProspectClaim,
  ProspectEvidence,
  ProspectFinding,
} from "@/core/ai-engine/contracts/prospect-analysis.contract";

export type MarketingChannel = "email" | "whatsapp" | "social";

export interface StrategyOption {
  id: string;
  strategyResultId: string;
  channel: MarketingChannel;
  objective: string;
  rationale: string;
  claimRefs: string[];
  reasoningRefs: string[];
  proposedNextAction: string;
  valueProposition: string;
  createdAt: string;
}

export interface StrategyResult {
  id: string;
  workspaceId: string;
  prospectWorkspaceId: string;
  leadId: string;
  options: StrategyOption[];
  nextQuestions: string[];
  unknowns: string[];
  createdAt: string;
}

export interface SelectedStrategyOption {
  strategyResultId: string;
  strategyOptionId: string;
  selectedAt: string;
}

export interface PersistableStrategyOption {
  id: string;
  channel: MarketingChannel;
  objective: string;
  rationale: string;
  claimRefs: string[];
  reasoningRefs: string[];
  proposedNextAction: string;
  valueProposition: string;
}

export interface CreateStrategyResultInput {
  id: string;
  userId: string;
  workspaceId: string;
  prospectWorkspaceId: string;
  leadId: string;
  nextQuestions: string[];
  unknowns: string[];
  options: PersistableStrategyOption[];
}

export type EngineStrategyOutput = EngineStrategyResult;

/**
 * Server-side payload sent to the AI engine `strategy` capability.
 *
 * It mirrors the engine `StrategyContextAdapter` input exactly.
 * `conversation` is intentionally absent (stays undefined) because the
 * strategy foundation does not run an interactive conversation.
 */
export type StrategyEngineContext = {
  prospect_id: string;
  evidence: ProspectEvidence[];
  claims: ProspectClaim[];
  findings: ProspectFinding[];
  user_input: string;
};

export interface StrategyResultView {
  strategyResult: StrategyResult;
  selection: SelectedStrategyOption | null;
}
