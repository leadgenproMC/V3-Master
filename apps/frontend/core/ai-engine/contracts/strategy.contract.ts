export type StrategyChannel =
  | "email"
  | "whatsapp"
  | "social";

export interface StrategyOption {
  id: string;
  channel: StrategyChannel;
  objective: string;
  rationale: string;
  claim_refs: string[];
  reasoning_refs: string[];
  proposed_next_action: string;
  value_proposition: string;
}

export interface StrategyResult {
  options: StrategyOption[];
  next_questions: string[];
  unknowns: string[];
}
