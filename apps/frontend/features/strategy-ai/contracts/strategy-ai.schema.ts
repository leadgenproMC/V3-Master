import { z } from "zod";

export const marketingChannelSchema = z.enum([
  "email",
  "whatsapp",
  "social",
]);

export const prospectEvidenceSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["fact", "signal", "user_provided"]),
  source: z.string().min(1),
  value: z.string().min(1),
  evidence_key: z.string().min(1),
});

export const prospectClaimSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["inference", "hypothesis", "unknown"]),
  statement: z.string().min(1),
  evidence_refs: z.array(z.string()),
  evidence_keys: z.array(z.string()),
  knowledge_rule_id: z.string(),
});

export const prospectFindingSchema = z.object({
  id: z.string().min(1),
  area: z.string().min(1),
  statement: z.string().min(1),
  claim_refs: z.array(z.string()),
  evidence_refs: z.array(z.string()),
});

export const prospectAnalysisResultSchema = z.object({
  focus: z.string(),
  evidence: z.array(prospectEvidenceSchema),
  claims: z.array(prospectClaimSchema),
  findings: z.array(prospectFindingSchema),
  next_questions: z.array(z.string()),
  summary: z.string(),
});

export const engineStrategyResultSchema = z.object({
  options: z.array(
    z.object({
      id: z.string().min(1),
      channel: marketingChannelSchema,
      objective: z.string().min(1),
      rationale: z.string().min(1),
      claim_refs: z.array(z.string()),
      reasoning_refs: z.array(z.string()),
      proposed_next_action: z.string().min(1),
      value_proposition: z.string().min(1),
    })
  ),
  next_questions: z.array(z.string()),
  unknowns: z.array(z.string()),
});

export const strategyResultIdSchema = z.string().uuid();

export const executeStrategyRequestSchema = z.object({
  prospectWorkspaceId: z.string().uuid(),
  userInput: z.string().trim().max(4000).optional(),
}).strict();

export const selectStrategyOptionRequestSchema = z.object({
  strategyOptionId: z.string().uuid(),
}).strict();

const databaseStrategyResultSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  prospect_workspace_id: z.string().uuid(),
  lead_id: z.string().uuid(),
  next_questions: z.array(z.string()),
  unknowns: z.array(z.string()),
  created_at: z.string(),
});

const databaseStrategyOptionSchema = z.object({
  id: z.string().uuid(),
  strategy_result_id: z.string().uuid(),
  channel: marketingChannelSchema,
  objective: z.string(),
  rationale: z.string(),
  claim_refs: z.array(z.string()),
  reasoning_refs: z.array(z.string()),
  proposed_next_action: z.string(),
  value_proposition: z.string(),
  created_at: z.string(),
});

export const databaseSelectedStrategyOptionSchema = z.object({
  strategy_result_id: z.string().uuid(),
  strategy_option_id: z.string().uuid(),
  selected_at: z.string(),
});

export const databaseStrategyResultListSchema = z.array(
  databaseStrategyResultSchema
);
export const databaseStrategyOptionListSchema = z.array(
  databaseStrategyOptionSchema
);
