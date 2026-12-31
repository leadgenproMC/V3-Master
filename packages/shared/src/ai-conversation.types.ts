// ============================================================
// LeadGenPro V3 - Shared: AI Conversation & Attempt Types
// Conceptual types for memory IA conversational persistence.
// These types describe the logical model; physical storage
// uses the existing ai_response_history table with additional
// columns expected in Supabase remote (see ai-context.types.ts
// for existing schema).
// ============================================================

export type ConversationStatus =
  | "active"
  | "archived"
  | "deleted";

export type AttemptStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "interrupted"
  | "cancelled";

export type ResponseStatus =
  | "pending"
  | "completed"
  | "failed";

export type SelectionStatus =
  | "active"
  | "superseded";

export interface Conversation {
  id: string;
  workspaceId: string;
  userId: string;
  organizationId: string | null;
  title: string | null;
  status: ConversationStatus;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface ConversationCreateInput {
  workspaceId: string;
  userId: string;
  organizationId?: string | null;
  title?: string | null;
}

export interface Attempt {
  id: string;
  operationId: string;
  conversationId: string;
  attemptNo: number;
  retryNo: number;
  status: AttemptStatus;
  leaseOwner: string | null;
  fencingToken: number;
  leaseExpiresAt: string | null;
  result: Record<string, unknown> | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AttemptCreateInput {
  operationId: string;
  conversationId: string;
  userId: string;
  workspaceId: string;
  workerId: string;
  attemptNo?: number;
  retryNo?: number;
}

export interface AttemptUpdateInput {
  status?: AttemptStatus;
  result?: Record<string, unknown>;
  error?: string | null;
}

export interface Response {
  id: string;
  operationId: string;
  conversationId: string;
  attemptId: string;
  status: ResponseStatus;
  result: Record<string, unknown> | null;
  error: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResponseCreateInput {
  operationId: string;
  conversationId: string;
  attemptId: string;
  userId: string;
  workspaceId: string;
  workerId: string;
  fencingToken: number;
  input: Record<string, unknown>;
}

export interface Selection {
  id: string;
  operationId: string;
  attemptId: string;
  selectionNo: number;
  selectedAt: string;
}

export interface SelectionCreateInput {
  operationId: string;
  attemptId: string;
  userId: string;
  workerId: string;
  fencingToken: number;
}

export interface SelectionCurrent {
  operationId: string;
  selectionNo: number;
  attemptId: string;
  updatedAt: string;
}

export interface FencingState {
  fencingToken: number;
  leaseOwner: string | null;
  leaseExpiresAt: string | null;
}

export interface ConversationWithAttempts extends Conversation {
  attempts: Attempt[];
}
