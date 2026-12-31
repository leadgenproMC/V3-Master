// ============================================================
// LeadGenPro V3 - Shared: AI Context Persistence Types
// TypeScript types for persisting and recovering AI Engine responses
// ============================================================

export type AIResponseStatus =
  | "pending"
  | "completed"
  | "failed"
  | "recovered";

export type AIContextDomain =
  | "lead-generator"
  | "lead-finder"
  | "prospect-profile"
  | "marketing-approach"
  | "prospect-workspace"
  | "workspace-editor"
  | "campaigns"
  | "analytics"
  | "stadistics"
  | "markets"
  | "calendar"
  | "dashboard"
  | "strategy-ai";

export type AIDataKind =
  | "verified"
  | "observed"
  | "inference"
  | "hypothesis"
  | "recommendation";

export interface AIResponseRecord {
  id: string;
  operationId: string;
  userId: string;
  workspaceId: string;
  organizationId: string | null;
  domain: AIContextDomain;
  capability: string;
  analysisType: string | null;
  prospectId: string | null;
  campaignId: string | null;
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  dataKind: AIDataKind[];
  status: AIResponseStatus;
  previousContextId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaveAIResponseInput {
  operationId: string;
  conversationId: string;
  attemptId: string;
  userId: string;
  workspaceId: string;
  workerId: string;
  fencingToken: number;
  organizationId?: string | null;
  domain: AIContextDomain;
  capability: string;
  analysisType?: string | null;
  prospectId?: string | null;
  campaignId?: string | null;
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  dataKind?: AIDataKind[];
  previousContextId?: string | null;
}

export interface RecoverAIContextInput {
  workspaceId: string;
  userId: string;
  domain?: AIContextDomain | null;
  capability?: string | null;
  prospectId?: string | null;
  campaignId?: string | null;
  limit?: number;
  offset?: number;
}

export interface RecoveredAIContext {
  records: AIResponseRecord[];
  total: number;
}

export interface AIContextSummary {
  totalResponses: number;
  byDomain: Record<string, number>;
  byCapability: Record<string, number>;
  byDataKind: Record<string, number>;
  lastResponseAt: string | null;
}

export { };
