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

import { z } from "zod";
import {
  engineStrategyResultSchema,
} from "@/features/strategy-ai/contracts/strategy-ai.schema";

export const StrategyChannelSchema = z.enum([
  "email",
  "whatsapp",
  "social",
]);

export function validateStrategyResult(
  result: unknown
): StrategyResult {
  return engineStrategyResultSchema.parse(result);
}

export { engineStrategyResultSchema };
