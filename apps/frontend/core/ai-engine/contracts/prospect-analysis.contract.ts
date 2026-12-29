export type ProspectEvidenceType =
  | "fact"
  | "signal"
  | "user_provided";

export type ProspectClaimType =
  | "inference"
  | "hypothesis"
  | "unknown";

export interface ProspectEvidence {
  id: string;
  type: ProspectEvidenceType;
  source: string;
  value: string;
  evidence_key: string;
}

export interface ProspectClaim {
  id: string;
  type: ProspectClaimType;
  statement: string;
  evidence_refs: string[];
  evidence_keys: string[];
  knowledge_rule_id: string;
}

export interface ProspectFinding {
  id: string;
  area: string;
  statement: string;
  claim_refs: string[];
  evidence_refs: string[];
}

export interface ProspectAnalysisResult {
  focus: string;
  evidence: ProspectEvidence[];
  claims: ProspectClaim[];
  findings: ProspectFinding[];
  next_questions: string[];
  summary: string;
}

import { prospectAnalysisResultSchema } from "@/features/strategy-ai/contracts/strategy-ai.schema";

export { prospectAnalysisResultSchema };

export function validateProspectAnalysisResult(
  result: unknown
): ProspectAnalysisResult {
  return prospectAnalysisResultSchema.parse(result);
}
