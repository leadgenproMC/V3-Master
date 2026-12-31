import {
  createSupabaseServerClient,
  type ServerSupabaseClient,
} from "@/lib/supabase/server";

import type {
  AIResponseRecord,
  SaveAIResponseInput,
  RecoverAIContextInput,
  RecoveredAIContext,
  AIContextSummary,
  AIContextDomain,
  AIDataKind,
} from "@shared/ai-context.types";
import type {
  Conversation,
  ConversationCreateInput,
  Attempt,
  AttemptCreateInput,
  AttemptStatus,
  Response,
  ResponseCreateInput,
  ResponseStatus,
  Selection,
  SelectionCreateInput,
  SelectionCurrent,
} from "@shared/ai-conversation.types";

/**
 * Validates workerId (UUID) and fencingToken (integer, 1..2147483647).
 * Throws if either is invalid. Called before every RPC that mutates
 * persistence state (createResponse, closeResponse, etc.).
 */
function validateWorkerIdAndFencingToken(
  userId: string,
  workerId: string,
  fencingToken: number,
): void {
  // Validate workerId: must be a non-empty UUID string
  const uuidRegex =
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  if (typeof workerId !== "string" || !workerId || !uuidRegex.test(workerId)) {
    throw new Error("AI_MESSAGE_CREATE_FAILED:missing_worker_id");
  }

  // Validate fencingToken: must be a safe integer in [1, 2147483647]
  if (
    typeof fencingToken !== "number" ||
    !Number.isSafeInteger(fencingToken) ||
    fencingToken < 1 ||
    fencingToken > 2147483647
  ) {
    throw new Error("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  }
}

export interface AIResponseRepository {
  save(
    input: SaveAIResponseInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<AIResponseRecord>;

  recover(
    input: RecoverAIContextInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<RecoveredAIContext>;

  getById(
    id: string,
    userId: string,
    workspaceId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<AIResponseRecord | null>;

  getSummary(
    workspaceId: string,
    userId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<AIContextSummary>;

  createConversation(
    input: ConversationCreateInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Conversation>;

  getConversation(
    conversationId: string,
    workspaceId: string,
    userId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Conversation | null>;

  listConversations(
    workspaceId: string,
    userId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Conversation[]>;

  archiveConversation(
    conversationId: string,
    workspaceId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<void>;

  createAttempt(
    input: AttemptCreateInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt>;

  getAttempts(
    operationId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt[]>;

  getActiveAttempt(
    operationId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt | null>;

  adquirirLease(
    attemptId: string,
    workerId: string,
    leaseTtlSeconds?: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt>;

  renovarLease(
    attemptId: string,
    workerId: string,
    fencingToken: number,
    leaseTtlSeconds?: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt>;

  tomarControlLease(
    attemptId: string,
    workerId: string,
    fencingToken: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt>;

  createResponse(
    input: ResponseCreateInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Response>;

  getResponse(
    responseId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Response | null>;

  closeResponse(
    responseId: string,
    userId: string,
    workerId: string,
    fencingToken: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Response>;

  createSelection(
    input: SelectionCreateInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Selection>;

  getSelectionCurrent(
    operationId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<SelectionCurrent | null>;

  getSelectionHistory(
    operationId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Selection[]>;

  cancelarOperacion(
    operationId: string,
    userId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<void>;

  interrumpirOperacion(
    operationId: string,
    workerId: string,
    fencingToken: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<void>;

  completarOperacion(
    operationId: string,
    workerId: string,
    fencingToken: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<void>;
}

function mapRowToRecord(row: unknown): AIResponseRecord {
  const r = row as Record<string, unknown>;
  return {
    id: r.id as string,
    operationId: r.operation_id as string,
    userId: r.user_id as string,
    workspaceId: r.workspace_id as string,
    organizationId: (r.organization_id ?? null) as string | null,
    domain: r.domain as AIContextDomain,
    capability: r.capability as string,
    analysisType: (r.analysis_type ?? null) as string | null,
    prospectId: (r.prospect_id ?? null) as string | null,
    campaignId: (r.campaign_id ?? null) as string | null,
    input: (r.input_payload ?? {}) as Record<string, unknown>,
    result: (r.result_payload ?? {}) as Record<string, unknown>,
    dataKind: (r.data_kind ?? ["inference"]) as AIDataKind[],
    status: r.status as ResponseStatus,
    previousContextId: (r.previous_context_id ?? null) as string | null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

function mapRowToConversation(row: unknown): Conversation {
  const r = row as Record<string, unknown>;
  const inputPayload = r.input_payload as Record<string, unknown> | null;
  return {
    id: r.id as string,
    workspaceId: r.workspace_id as string,
    userId: r.user_id as string,
    organizationId: (r.organization_id ?? null) as string | null,
    title: inputPayload?.title as string | null,
    status: (r.status as Conversation["status"]) ?? "active",
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
    archivedAt: inputPayload?.archived_at as string | null,
  };
}

function mapRowToAttempt(row: unknown): Attempt {
  const r = row as Record<string, unknown>;
  const input = r.input_payload as Record<string, unknown> | null;
  return {
    id: r.id as string,
    operationId: r.operation_id as string,
    conversationId: r.conversation_id as string,
    attemptNo: (input?.attempt_no as number) ?? 0,
    retryNo: (input?.retry_no as number) ?? 0,
    status: (r.status as AttemptStatus) ?? "pending",
    leaseOwner: r.lease_owner as string | null,
    fencingToken: Number(r.fencing_token ?? 1),
    leaseExpiresAt: r.lease_expires_at as string | null,
    result: (r.result_payload ?? null) as Record<string, unknown> | null,
    error: input?.error as string | null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

function mapRowToResponse(row: unknown): Response {
  const r = row as Record<string, unknown>;
  const input = r.input_payload as Record<string, unknown> | null;
  return {
    id: r.id as string,
    operationId: r.operation_id as string,
    conversationId: r.conversation_id as string,
    attemptId: r.attempt_id as string,
    status: r.status as ResponseStatus,
    result: (r.result_payload ?? null) as Record<string, unknown> | null,
    error: input?.error as string | null,
    closedAt: r.closed_at as string | null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

function mapRowToSelection(row: unknown): Selection {
  const r = row as Record<string, unknown>;
  const input = r.input_payload as Record<string, unknown> | null;
  return {
    id: r.id as string,
    operationId: r.operation_id as string,
    attemptId: r.attempt_id as string,
    selectionNo: (input?.selection_no as number) ?? 0,
    selectedAt: (input?.selected_at as string) ?? r.created_at,
  };
}

export class AIResponseRepositoryImpl implements AIResponseRepository {
  async save(
    input: SaveAIResponseInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<AIResponseRecord> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    validateWorkerIdAndFencingToken(input.userId, input.workerId, input.fencingToken);

    const inputPayload: Record<string, unknown> = {
      ...input.input,
      domain: input.domain,
      capability: input.capability,
      analysisType: input.analysisType ?? null,
      prospectId: input.prospectId ?? null,
      campaignId: input.campaignId ?? null,
      previousContextId: input.previousContextId ?? null,
    };

    const { data, error } = await supabase.rpc("rpc_create_ai_message", {
      p_conversation_id: input.conversationId,
      p_operation_id: input.operationId,
      p_attempt_id: input.attemptId,
      p_user_id: input.userId,
      p_workspace_id: input.workspaceId,
      p_worker_id: input.workerId,
      p_fencing_token: input.fencingToken,
      p_role: "assistant",
      p_content: JSON.stringify(input.input),
      p_input_payload: inputPayload,
    });

    if (error || !data) {
      throw new Error(
        `AI_MESSAGE_CREATE_FAILED:${error?.message ?? "no_data"}`,
      );
    }

    return {
      id: data.message_id,
      operationId: input.operationId,
      userId: input.userId,
      workspaceId: input.workspaceId,
      organizationId: input.organizationId ?? null,
      domain: input.domain,
      capability: input.capability,
      analysisType: input.analysisType ?? null,
      prospectId: input.prospectId ?? null,
      campaignId: input.campaignId ?? null,
      input: inputPayload,
      result: input.result,
      dataKind: input.dataKind ?? ["inference"],
      status: "pending",
      previousContextId: input.previousContextId ?? null,
      createdAt: data.created_at,
      updatedAt: data.created_at,
    };
  }

  async recover(
    input: RecoverAIContextInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<RecoveredAIContext> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    let query = supabase
      .from("ai_messages")
      .select("*", { count: "exact" })
      .eq("user_id", input.userId)
      .eq("workspace_id", input.workspaceId)
      .order("created_at", { ascending: false });

    if (input.domain) {
      query = query.eq("input_payload->>domain", input.domain);
    }

    if (input.capability) {
      query = query.eq("input_payload->>capability", input.capability);
    }

    if (input.prospectId) {
      query = query.eq("input_payload->>prospectId", input.prospectId);
    }

    if (input.campaignId) {
      query = query.eq("input_payload->>campaignId", input.campaignId);
    }

    const limit = input.limit ?? 50;
    const offset = input.offset ?? 0;
    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      throw new Error(`AI_MESSAGE_RECOVER_FAILED:${error.message}`);
    }

    return {
      records: (data ?? []).map(mapRowToRecord),
      total: count ?? 0,
    };
  }

  async getById(
    id: string,
    userId: string,
    workspaceId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<AIResponseRecord | null> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_messages")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (error) {
      throw new Error(`AI_MESSAGE_GET_FAILED:${error.message}`);
    }

    if (!data) {
      return null;
    }

    return mapRowToRecord(data);
  }

  async getSummary(
    workspaceId: string,
    userId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<AIContextSummary> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_messages")
      .select("input_payload, created_at")
      .eq("user_id", userId)
      .eq("workspace_id", workspaceId);

    if (error) {
      throw new Error(`AI_MESSAGE_SUMMARY_FAILED:${error.message}`);
    }

    const records = (data ?? []) as Array<{
      input_payload: unknown;
      created_at: string;
    }>;

    const byDomain: Record<string, number> = {};
    const byCapability: Record<string, number> = {};
    const byDataKind: Record<string, number> = {};
    let lastResponseAt: string | null = null;

    for (const r of records) {
      const payload = r.input_payload as Record<string, unknown> | null;
      const domain = payload?.domain as string | null;
      const capability = payload?.capability as string | null;
      const dataKind = payload?.dataKind as string | null;

      if (domain) {
        byDomain[domain] = (byDomain[domain] ?? 0) + 1;
      }
      if (capability) {
        byCapability[capability] = (byCapability[capability] ?? 0) + 1;
      }
      if (dataKind) {
        byDataKind[dataKind] = (byDataKind[dataKind] ?? 0) + 1;
      }

      if (!lastResponseAt || r.created_at > lastResponseAt) {
        lastResponseAt = r.created_at;
      }
    }

    return {
      totalResponses: records.length,
      byDomain,
      byCapability,
      byDataKind,
      lastResponseAt,
    };
  }

  // ============================================================
  // Conversation operations
  // ============================================================

  async createConversation(
    input: ConversationCreateInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Conversation> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const conversationId = `conv-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    const { error } = await supabase.from("ai_conversations").insert([
      {
        id: conversationId,
        workspace_id: input.workspaceId,
        user_id: input.userId,
        organization_id: input.organizationId ?? null,
        title: input.title ?? null,
        status: "active",
        created_at: now,
        updated_at: now,
      },
    ]);

    if (error) {
      throw new Error(`CONVERSATION_CREATE_FAILED:${error.message}`);
    }

    return {
      id: conversationId,
      workspaceId: input.workspaceId,
      userId: input.userId,
      organizationId: input.organizationId ?? null,
      title: input.title ?? null,
      status: "active",
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    };
  }

  async getConversation(
    conversationId: string,
    workspaceId: string,
    userId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Conversation | null> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_conversations")
      .select("*")
      .eq("id", conversationId)
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new Error(`CONVERSATION_GET_FAILED:${error.message}`);
    }

    if (!data) {
      return null;
    }

    return mapRowToConversation(data);
  }

  async listConversations(
    workspaceId: string,
    userId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Conversation[]> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_conversations")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`CONVERSATION_LIST_FAILED:${error.message}`);
    }

    return (data ?? []).map(mapRowToConversation);
  }

  async archiveConversation(
    conversationId: string,
    workspaceId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<void> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const now = new Date().toISOString();
    const { error } = await supabase
      .from("ai_conversations")
      .update({
        status: "archived",
        archived_at: now,
        updated_at: now,
      })
      .eq("id", conversationId)
      .eq("workspace_id", workspaceId);

    if (error) {
      throw new Error(`CONVERSATION_ARCHIVE_FAILED:${error.message}`);
    }
  }

  // ============================================================
  // Attempt operations
  // ============================================================

  async createAttempt(
    input: AttemptCreateInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase.rpc(
      "rpc_create_ai_operation_and_attempt",
      {
        p_conversation_id: input.conversationId,
        p_user_id: input.userId,
        p_workspace_id: input.workspaceId,
        p_organization_id: null,
        p_capability: "attempt",
        p_ttl_seconds: 300,
        p_worker_id: input.workerId,
      },
    );

    if (error || !data) {
      throw new Error(
        `ATTEMPT_CREATE_FAILED:${error?.message ?? "no_data"}`,
      );
    }

    return {
      id: data.attempt_id,
      operationId: data.operation_id,
      conversationId: input.conversationId,
      attemptNo: data.attempt_no,
      retryNo: data.retry_no,
      status: data.status as AttemptStatus,
      leaseOwner: data.lease_owner ?? null,
      fencingToken: data.fencing_token ?? 1,
      leaseExpiresAt: data.lease_expires_at ?? null,
      result: null,
      error: null,
      createdAt: data.created_at,
      updatedAt: data.created_at,
    };
  }

  async getAttempts(
    operationId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt[]> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_operation_attempts")
      .select("*")
      .eq("operation_id", operationId)
      .order("attempt_no", { ascending: true });

    if (error) {
      throw new Error(`ATTEMPTS_LIST_FAILED:${error.message}`);
    }

    return (data ?? []).map(mapRowToAttempt);
  }

  async getActiveAttempt(
    operationId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt | null> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_operation_attempts")
      .select("*")
      .eq("operation_id", operationId)
      .eq("status", "running")
      .maybeSingle();

    if (error) {
      throw new Error(`ATTEMPT_GET_ACTIVE_FAILED:${error.message}`);
    }

    if (!data) {
      return null;
    }

    return mapRowToAttempt(data);
  }

  async adquirirLease(
    attemptId: string,
    workerId: string,
    leaseTtlSeconds: number = 300,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase.rpc("rpc_acquire_ai_lease", {
      p_attempt_id: attemptId,
      p_worker_id: workerId,
      p_ttl_seconds: leaseTtlSeconds,
    });

    if (error || !data) {
      throw new Error(
        `LEASE_ACQUISITION_FAILED:${error?.message ?? "no_data"}`,
      );
    }

    return {
      id: data.attempt_id,
      operationId: data.operation_id,
      conversationId: data.conversation_id,
      attemptNo: data.attempt_no,
      retryNo: data.retry_no,
      status: data.status as AttemptStatus,
      leaseOwner: data.lease_owner ?? null,
      fencingToken: data.fencing_token ?? 1,
      leaseExpiresAt: data.lease_expires_at ?? null,
      result: null,
      error: null,
      createdAt: data.created_at,
      updatedAt: data.created_at,
    };
  }

  async renovarLease(
    attemptId: string,
    workerId: string,
    fencingToken: number,
    leaseTtlSeconds: number = 300,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase.rpc("rpc_renew_ai_lease", {
      p_attempt_id: attemptId,
      p_worker_id: workerId,
      p_fencing_token: fencingToken,
      p_ttl_seconds: leaseTtlSeconds,
    });

    if (error || !data) {
      throw new Error(`LEASE_RENEWAL_FAILED:${error?.message ?? "no_data"}`);
    }

    return {
      id: data.attempt_id,
      operationId: data.operation_id,
      conversationId: data.conversation_id,
      attemptNo: data.attempt_no,
      retryNo: data.retry_no,
      status: data.status as AttemptStatus,
      leaseOwner: data.lease_owner ?? null,
      fencingToken: data.fencing_token ?? 1,
      leaseExpiresAt: data.lease_expires_at ?? null,
      result: null,
      error: null,
      createdAt: data.created_at,
      updatedAt: data.created_at,
    };
  }

  async tomarControlLease(
    attemptId: string,
    workerId: string,
    fencingToken: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Attempt> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase.rpc("rpc_takeover_ai_lease", {
      p_attempt_id: attemptId,
      p_worker_id: workerId,
      p_fencing_token: fencingToken,
    });

    if (error || !data) {
      throw new Error(`TAKEOVER_FAILED:${error?.message ?? "no_data"}`);
    }

    return {
      id: data.attempt_id,
      operationId: data.operation_id,
      conversationId: data.conversation_id,
      attemptNo: data.attempt_no,
      retryNo: data.retry_no,
      status: data.status as AttemptStatus,
      leaseOwner: data.lease_owner ?? null,
      fencingToken: data.fencing_token ?? 1,
      leaseExpiresAt: data.lease_expires_at ?? null,
      result: null,
      error: null,
      createdAt: data.created_at,
      updatedAt: data.created_at,
    };
  }

  // ============================================================
  // Response operations
  // ============================================================

  async createResponse(
    input: ResponseCreateInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Response> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    validateWorkerIdAndFencingToken(input.userId, input.workerId, input.fencingToken);

    const { data, error } = await supabase.rpc("rpc_create_ai_message", {
      p_conversation_id: input.conversationId,
      p_operation_id: input.operationId,
      p_attempt_id: input.attemptId,
      p_user_id: input.userId,
      p_workspace_id: input.workspaceId,
      p_worker_id: input.workerId,
      p_fencing_token: input.fencingToken,
      p_role: "assistant",
      p_content: JSON.stringify(input.input),
      p_input_payload: input.input,
    });

    if (error || !data) {
      throw new Error(
        `RESPONSE_CREATE_FAILED:${error?.message ?? "no_data"}`,
      );
    }

    return {
      id: data.message_id,
      operationId: input.operationId,
      conversationId: input.conversationId,
      attemptId: input.attemptId,
      status: "pending",
      result: null,
      error: null,
      closedAt: null,
      createdAt: data.created_at,
      updatedAt: data.created_at,
    };
  }

  async getResponse(
    responseId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Response | null> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_messages")
      .select("*")
      .eq("id", responseId)
      .maybeSingle();

    if (error) {
      throw new Error(`RESPONSE_GET_FAILED:${error.message}`);
    }

    if (!data) {
      return null;
    }

    return mapRowToResponse(data);
  }

  async closeResponse(
    responseId: string,
    userId: string,
    workerId: string,
    fencingToken: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Response> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    validateWorkerIdAndFencingToken(userId, workerId, fencingToken);

    const { data, error } = await supabase.rpc(
      "rpc_close_ai_message_and_attempt",
      {
        p_message_id: responseId,
        p_user_id: userId,
        p_worker_id: workerId,
        p_fencing_token: fencingToken,
      },
    );

    if (error || !data) {
      throw new Error(
        `RESPONSE_CLOSE_FAILED:${error?.message ?? "already_closed"}`,
      );
    }

    return {
      id: data.message_id,
      operationId: data.operation_id,
      conversationId: "",
      attemptId: data.attempt_id,
      status: data.status as ResponseStatus,
      result: null,
      error: null,
      closedAt: data.closed_at,
      createdAt: data.created_at,
      updatedAt: data.created_at,
    };
  }

  // ============================================================
  // Selection operations
  // ============================================================

  async createSelection(
    input: SelectionCreateInput,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Selection> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase.rpc("rpc_select_ai_attempt", {
      p_operation_id: input.operationId,
      p_attempt_id: input.attemptId,
      p_worker_id: input.workerId,
      p_fencing_token: input.fencingToken,
    });

    if (error || !data) {
      throw new Error(
        `SELECTION_CREATE_FAILED:${error?.message ?? "no_data"}`,
      );
    }

    return {
      id: data.selection_id,
      operationId: input.operationId,
      attemptId: input.attemptId,
      selectionNo: data.selection_no,
      selectedAt: data.selected_at,
    };
  }

  async getSelectionCurrent(
    operationId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<SelectionCurrent | null> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_operation_selected_attempt")
      .select("*")
      .eq("operation_id", operationId)
      .is("superseded_at", null)
      .maybeSingle();

    if (error) {
      throw new Error(`SELECTION_GET_CURRENT_FAILED:${error.message}`);
    }

    if (!data) {
      return null;
    }

    return {
      operationId: data.operation_id,
      selectionNo: data.selection_no,
      attemptId: data.attempt_id,
      updatedAt: data.selected_at,
    };
  }

  async getSelectionHistory(
    operationId: string,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<Selection[]> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { data, error } = await supabase
      .from("ai_operation_selected_attempt")
      .select("*")
      .eq("operation_id", operationId)
      .order("selection_no", { ascending: true });

    if (error) {
      throw new Error(`SELECTION_HISTORY_FAILED:${error.message}`);
    }

    return (data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      operationId: row.operation_id as string,
      attemptId: row.attempt_id as string,
      selectionNo: row.selection_no as number,
      selectedAt: row.selected_at as string,
    }));
  }

  async cancelarOperacion(
    operationId: string,
    workerId: string | null,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<void> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { error } = await supabase.rpc("rpc_cancel_ai_operation", {
      p_operation_id: operationId,
      p_user_id: workerId,
    });

    if (error) {
      throw new Error(`CANCEL_OPERATION_FAILED:${error.message}`);
    }
  }

  async interrumpirOperacion(
    operationId: string,
    workerId: string,
    fencingToken: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<void> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { error } = await supabase.rpc("rpc_interrupt_ai_operation", {
      p_operation_id: operationId,
      p_worker_id: workerId,
      p_fencing_token: fencingToken,
    });

    if (error) {
      throw new Error(`INTERRUPT_OPERATION_FAILED:${error.message}`);
    }
  }

  async completarOperacion(
    operationId: string,
    workerId: string,
    fencingToken: number,
    supabaseClient?: ServerSupabaseClient,
  ): Promise<void> {
    const supabase = supabaseClient ?? (await createSupabaseServerClient());

    const { error } = await supabase.rpc("rpc_completar_operacion", {
      p_operation_id: operationId,
      p_worker_id: workerId,
      p_fencing_token: fencingToken,
    });

    if (error) {
      throw new Error(`COMPLETE_OPERATION_FAILED:${error.message}`);
    }
  }
}

export const aiResponseRepository: AIResponseRepository =
  new AIResponseRepositoryImpl();
