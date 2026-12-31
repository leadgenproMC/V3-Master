import {
  aiResponseRepository,
} from "./repository";

import type {
  SaveAIResponseInput,
  RecoverAIContextInput,
  RecoveredAIContext,
  AIResponseRecord,
  AIContextSummary,
  AIContextDomain,
} from "@shared/ai-context.types";

import type {
  Conversation,
  ConversationCreateInput,
  Attempt,
  AttemptCreateInput,
  Response,
  ResponseCreateInput,
  Selection,
  SelectionCreateInput,
  SelectionCurrent,
} from "@shared/ai-conversation.types";

export type {
  SaveAIResponseInput,
  RecoverAIContextInput,
  RecoveredAIContext,
  AIResponseRecord,
  AIContextSummary,
  AIContextDomain,
  AIResponseStatus,
  AIDataKind,
} from "@shared/ai-context.types";

export type {
  Conversation,
  ConversationCreateInput,
  Attempt,
  AttemptCreateInput,
  AttemptUpdateInput,
  AttemptStatus,
  Response,
  ResponseCreateInput,
  ResponseStatus,
  Selection,
  SelectionCreateInput,
  SelectionCurrent,
} from "@shared/ai-conversation.types";

import {
  getWorkspaceTenantInfo,
} from "@/core/tenant/services/tenant.service";

export class AIContextService {

  static async saveResponse(
    input: SaveAIResponseInput,
  ): Promise<AIResponseRecord> {
    return aiResponseRepository.save(input);
  }

  static async recoverContext(
    input: RecoverAIContextInput,
  ): Promise<RecoveredAIContext> {
    return aiResponseRepository.recover(input);
  }

  static async getResponseById(
    id: string,
    userId: string,
    workspaceId: string,
  ): Promise<AIResponseRecord | null> {
    return aiResponseRepository.getById(id, userId, workspaceId);
  }

  static async getContextSummary(
    workspaceId: string,
    userId: string,
  ): Promise<AIContextSummary> {
    return aiResponseRepository.getSummary(workspaceId, userId);
  }

  // ============================================================
  // Conversation operations
  // ============================================================

  static async createConversation(
    input: ConversationCreateInput,
  ): Promise<Conversation> {
    return aiResponseRepository.createConversation(input);
  }

  static async getConversation(
    conversationId: string,
    workspaceId: string,
    userId: string,
  ): Promise<Conversation | null> {
    return aiResponseRepository.getConversation(conversationId, workspaceId, userId);
  }

  static async listConversations(
    workspaceId: string,
    userId: string,
  ): Promise<Conversation[]> {
    return aiResponseRepository.listConversations(workspaceId, userId);
  }

  static async archiveConversation(
    conversationId: string,
    workspaceId: string,
  ): Promise<void> {
    return aiResponseRepository.archiveConversation(conversationId, workspaceId);
  }

  // ============================================================
  // Attempt operations
  // ============================================================

  static async createAttempt(
    input: AttemptCreateInput,
  ): Promise<Attempt> {
    return aiResponseRepository.createAttempt(input);
  }

  static async getAttempts(
    operationId: string,
  ): Promise<Attempt[]> {
    return aiResponseRepository.getAttempts(operationId);
  }

  static async getActiveAttempt(
    operationId: string,
  ): Promise<Attempt | null> {
    return aiResponseRepository.getActiveAttempt(operationId);
  }

  static async adquirirLease(
    attemptId: string,
    workerId: string,
    leaseTtlSeconds?: number,
  ): Promise<Attempt> {
    return aiResponseRepository.adquirirLease(attemptId, workerId, leaseTtlSeconds);
  }

  static async renovarLease(
    attemptId: string,
    workerId: string,
    fencingToken: number,
    leaseTtlSeconds?: number,
  ): Promise<Attempt> {
    return aiResponseRepository.renovarLease(attemptId, workerId, fencingToken, leaseTtlSeconds);
  }

  static async tomarControlLease(
    attemptId: string,
    workerId: string,
    fencingToken: number,
  ): Promise<Attempt> {
    return aiResponseRepository.tomarControlLease(attemptId, workerId, fencingToken);
  }

  // ============================================================
  // Response operations
  // ============================================================

  static async createResponse(
    input: ResponseCreateInput,
  ): Promise<Response> {
    return aiResponseRepository.createResponse(input);
  }

  static async getResponse(
    responseId: string,
  ): Promise<Response | null> {
    return aiResponseRepository.getResponse(responseId);
  }

  static async closeResponse(
    responseId: string,
    userId: string,
    workerId: string,
    fencingToken: number,
  ): Promise<Response> {
    return aiResponseRepository.closeResponse(responseId, userId, workerId, fencingToken);
  }

  // ============================================================
  // Selection operations
  // ============================================================

  static async createSelection(
    input: SelectionCreateInput,
  ): Promise<Selection> {
    return aiResponseRepository.createSelection(input);
  }

  static async getSelectionCurrent(
    operationId: string,
  ): Promise<SelectionCurrent | null> {
    return aiResponseRepository.getSelectionCurrent(operationId);
  }

  static async getSelectionHistory(
    operationId: string,
  ): Promise<Selection[]> {
    return aiResponseRepository.getSelectionHistory(operationId);
  }

  /**
   * Resuelve el organizationId a partir del workspace, validando que el usuario
   * tenga membresía en dicho workspace. Se utiliza getWorkspaceTenantInfo que
   * ya valida la existencia del workspace y devuelve el ownerId (organization_id
   * para b2b, owner_id para b2c).
   */
  static async resolveOrganizationId(
    workspaceId: string,
  ): Promise<string | null> {
    const tenantInfo = await getWorkspaceTenantInfo(workspaceId);

    if (tenantInfo.ownerType === "organization") {
      return tenantInfo.ownerId;
    }

    return null;
  }

  /**
   * Determina el dominio de origen a partir de la ruta o contexto del llamante.
   * Se recibe explícitamente para evitar inferencias incorrectas.
   */
  static resolveDomain(
    domainHint: string | null,
  ): AIContextDomain {
    const knownDomains: AIContextDomain[] = [
      "lead-generator", "lead-finder", "prospect-profile",
      "marketing-approach", "prospect-workspace", "workspace-editor",
      "campaigns", "analytics", "stadistics", "markets",
      "calendar", "dashboard", "strategy-ai",
    ];

    if (domainHint && knownDomains.includes(domainHint as AIContextDomain)) {
      return domainHint as AIContextDomain;
    }

    return "dashboard";
  }

  // ============================================================
  // Operation lifecycle operations
  // ============================================================

  static async cancelarOperacion(
    operationId: string,
    userId: string,
  ): Promise<void> {
    return aiResponseRepository.cancelarOperacion(operationId, userId);
  }

  static async interrumpirOperacion(
    operationId: string,
    workerId: string,
    fencingToken: number,
  ): Promise<void> {
    return aiResponseRepository.interrumpirOperacion(operationId, workerId, fencingToken);
  }

  static async completarOperacion(
    operationId: string,
    workerId: string,
    fencingToken: number,
  ): Promise<void> {
    return aiResponseRepository.completarOperacion(operationId, workerId, fencingToken);
  }
}

export const aiContextService = AIContextService;