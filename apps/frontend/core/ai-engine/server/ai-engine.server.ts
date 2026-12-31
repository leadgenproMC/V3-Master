import "server-only";

import type {
  AnalyzeRequest,
  AnalyzeResponse,
} from "../contracts/analyze.contract";

import { AIProvider } from "../providers/ai-provider";
import {
  getWorkspacePlanAndFeatures,
} from "@/core/billing/services/billing-entitlements.service";

import {
  getWorkspaceTenantInfo,
} from "@/core/tenant/services/tenant.service";

import { getUser } from "@/core/auth/server/get-user";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import { aiContextService } from "../persistence/service";
import type {
  SaveAIResponseInput,
  AIContextDomain,
  RecoveredAIContext,
  Conversation,
  ConversationCreateInput,
  Attempt,
  AttemptCreateInput,
  Response,
  ResponseCreateInput,
  Selection,
  SelectionCreateInput,
  SelectionCurrent,
} from "../persistence/service";

const AI_ENGINE_URL =
  process.env.AI_ENGINE_URL ?? "http://127.0.0.1:8000";

const AI_GENERATE_FEATURE = "ai.generate";

const CAPABILITY_TO_DOMAIN: Record<string, AIContextDomain> = {
  discovery_analysis: "lead-generator",
  commercial_analysis: "lead-finder",
  prospect_analysis: "prospect-profile",
  content_generation: "campaigns",
  analytics_insights: "analytics",
  stadistics_analysis: "stadistics",
  dashboard_strategy: "dashboard",
  strategy: "strategy-ai",
  market_conversation: "markets",
  ai_research: "markets",
  ai_analyze: "lead-finder",
  ai_qualify: "lead-finder",
  ai_interpret: "prospect-profile",
  ai_propose: "marketing-approach",
  ai_plan: "marketing-approach",
  marketing_communication: "marketing-approach",
  ai_consumer_behavior: "analytics",
  market_research: "markets",
};

export class AIEngineError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, status: number, message?: string) {
    super(message || code);
    this.code = code;
    this.status = status;
    this.name = "AIEngineError";
  }
}

function getProvider(): AIProvider {
  return new HttpAIProvider();
}

class HttpAIProvider implements AIProvider {
  async analyze<TResult>(
    request: AnalyzeRequest,
    options?: { headers?: Record<string, string> }
  ): Promise<AnalyzeResponse<TResult>> {
    let httpResponse;
    try {
      httpResponse = await fetch(
        `${AI_ENGINE_URL.replace(/\/$/, "")}/analyze`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...options?.headers,
          },
          body: JSON.stringify(request),
          cache: "no-store",
        }
      );
    } catch {
      throw new AIEngineError("AI_ENGINE_UNAVAILABLE", 502);
    }

    if (!httpResponse.ok) {
      const detail = await httpResponse.text();
      let errorCode: string;

      try {
        const parsed = JSON.parse(detail);
        if (parsed && typeof parsed === "object") {
          const detailField =
            (parsed as Record<string, unknown>).detail ||
            (parsed as Record<string, unknown>).error;
          if (typeof detailField === "string") {
            errorCode = detailField;
          } else {
            errorCode = "AI_ENGINE_UNAVAILABLE";
          }
        } else {
          errorCode = "AI_ENGINE_UNAVAILABLE";
        }
      } catch {
        errorCode = "AI_ENGINE_UNAVAILABLE";
      }

      throw new AIEngineError(errorCode, httpResponse.status);
    }

    return (await httpResponse.json()) as AnalyzeResponse<TResult>;
  }
}

async function assertAiGenerateEnabled(
  userId: string,
  workspaceId: string,
): Promise<void> {
  const { features } = await getWorkspacePlanAndFeatures(userId, workspaceId);

  if (
    !features.includes(
      AI_GENERATE_FEATURE,
    )
  ) {
    throw new Error("AI_FEATURE_NOT_ENABLED");
  }
}

async function assertMarketResearchEnabled(
  userId: string,
  workspaceId: string,
): Promise<void> {
  const { features } = await getWorkspacePlanAndFeatures(userId, workspaceId);

  if (!features.includes("markets.research")) {
    throw new Error("MARKET_RESEARCH_REQUIRED");
  }
}

export async function analyzeWithAIEngineServer<TResult>(
  request: AnalyzeRequest,
  options?: { headers?: Record<string, string> }
): Promise<AnalyzeResponse<TResult>> {
  const user = await getUser();

  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session || !session.access_token) {
    throw new Error("UNAUTHENTICATED");
  }

  if (session.user.id !== user.id) {
    throw new Error("USER_IDENTITY_MISMATCH");
  }

  await assertAiGenerateEnabled(user.id, request.workspace_id);

  if (request.capability === "market_research") {
    await assertMarketResearchEnabled(user.id, request.workspace_id);
  }

  const tenantInfo =
    await getWorkspaceTenantInfo(request.workspace_id);

  const enrichedRequest: AnalyzeRequest = {
    ...request,
    tenant_type: tenantInfo.tenantType,
    owner_type: tenantInfo.ownerType,
    owner_id: tenantInfo.ownerId,
    messages: request.messages ?? [],
  };

  const headers: Record<string, string> = {
    ...(options?.headers ?? {}),
    Authorization: `Bearer ${session.access_token}`,
  };

  const response = (await getProvider().analyze(enrichedRequest, { headers })) as AnalyzeResponse<TResult>;

  try {
    const domain = CAPABILITY_TO_DOMAIN[request.capability] ?? "dashboard";
    const operationId = `ai-${request.workspace_id}-${request.capability}-${crypto.randomUUID()}`;
    const prospectIdFromContext =
      request.context &&
      typeof request.context === "object" &&
      "prospect_id" in request.context
        ? (request.context as Record<string, unknown>)["prospect_id"]
        : null;
    const conversationIdFromContext =
      request.context &&
      typeof request.context === "object" &&
      "conversation_id" in request.context
        ? (request.context as Record<string, unknown>)["conversation_id"]
        : null;

    let previousContext: RecoveredAIContext = { records: [], total: 0 };

    if (
      typeof prospectIdFromContext === "string" &&
      prospectIdFromContext.length > 0
    ) {
      try {
        previousContext = await aiContextService.recoverContext({
          workspaceId: request.workspace_id,
          userId: user.id,
          domain,
          capability: request.capability,
          prospectId: prospectIdFromContext,
          limit: 1,
        });
      } catch (recoverError) {
        previousContext = { records: [], total: 0 };
        console.error(
          "AI_CONTEXT_RECOVERY_FAILED",
          recoverError instanceof Error ? recoverError.message : String(recoverError)
        );
      }
    }

    // Identify or create conversation for this message
    let conversationId = typeof conversationIdFromContext === "string" && conversationIdFromContext.length > 0
      ? conversationIdFromContext
      : null;

    if (!conversationId) {
      try {
        const createdConversation = await aiContextService.createConversation({
          workspaceId: request.workspace_id,
          userId: user.id,
          organizationId:
            tenantInfo.ownerType === "organization" ? tenantInfo.ownerId : null,
          title: null,
        });
        conversationId = createdConversation.id;
      } catch (convError) {
        console.error(
          "AI_CONVERSATION_CREATE_FAILED",
          convError instanceof Error ? convError.message : String(convError)
        );
      }
    }

    // Create attempt for this AI execution
    let attemptId: string | null = null;
    let attemptFencingToken: number | null = null;
    if (conversationId) {
      try {
        const attempt = await aiContextService.createAttempt({
          operationId,
          conversationId,
          userId: user.id,
          workspaceId: request.workspace_id,
          workerId: user.id,
        });
        attemptId = attempt.id;
        attemptFencingToken = attempt.fencingToken;

        // Acquire lease for this attempt
        await aiContextService.adquirirLease(attemptId, user.id, 300);
      } catch (leaseError) {
        console.error(
          "AI_LEASE_ACQUIRE_FAILED",
          leaseError instanceof Error ? leaseError.message : String(leaseError)
        );
        attemptId = null;
      }
    }

    let responseId: string | null = null;
    if (attemptId && conversationId && attemptFencingToken !== null) {
      const saveInput: SaveAIResponseInput = {
        operationId,
        conversationId,
        attemptId,
        userId: user.id,
        workspaceId: request.workspace_id,
        workerId: user.id,
        fencingToken: attemptFencingToken,
        organizationId:
          tenantInfo.ownerType === "organization" ? tenantInfo.ownerId : null,
        domain,
        capability: request.capability,
        analysisType: null,
        input: request.context,
        result: response.result as Record<string, unknown>,
        prospectId:
          typeof prospectIdFromContext === "string"
            ? prospectIdFromContext
            : null,
        previousContextId:
          previousContext.records.length > 0
            ? previousContext.records[0].id
            : null,
      };

      try {
        const saved = await aiContextService.saveResponse(saveInput);
        responseId = saved.id;
      } catch (saveError) {
        console.error(
          "AI_PERSISTENCE_FAILED",
          saveError instanceof Error ? saveError.message : String(saveError),
        );
      }
    }

    // Close the response and coordinate with the attempt
    if (responseId && attemptId && attemptFencingToken !== null) {
      try {
        await aiContextService.closeResponse(
          responseId,
          user.id,
          user.id,
          attemptFencingToken
        );
      } catch (closeError) {
        console.error(
          "AI_RESPONSE_CLOSE_FAILED",
          closeError instanceof Error ? closeError.message : String(closeError)
        );
      }
    }
  } catch {
    // Persistence failure is non-fatal: the AI response is still returned.
  }

  return response;
}

export async function crearConversacion(
  input: ConversationCreateInput,
): Promise<Conversation> {
  return aiContextService.createConversation(input);
}

export async function listConversaciones(
  workspaceId: string,
  userId: string,
): Promise<Conversation[]> {
  return aiContextService.listConversations(workspaceId, userId);
}

export async function getConversacion(
  conversationId: string,
  workspaceId: string,
  userId: string,
): Promise<Conversation | null> {
  return aiContextService.getConversation(conversationId, workspaceId, userId);
}

export async function archivarConversacion(
  conversationId: string,
  workspaceId: string,
): Promise<void> {
  return aiContextService.archiveConversation(conversationId, workspaceId);
}

export async function crearIntento(
  input: AttemptCreateInput,
): Promise<Attempt> {
  return aiContextService.createAttempt(input);
}

export async function getIntentos(
  operationId: string,
): Promise<Attempt[]> {
  return aiContextService.getAttempts(operationId);
}

export async function getIntentoActivo(
  operationId: string,
): Promise<Attempt | null> {
  return aiContextService.getActiveAttempt(operationId);
}

export async function crearRespuesta(
  input: ResponseCreateInput,
): Promise<Response> {
  return aiContextService.createResponse(input);
}

export async function getRespuesta(
  responseId: string,
): Promise<Response | null> {
  return aiContextService.getResponse(responseId);
}

export async function closeRespuesta(
  responseId: string,
  userId: string,
  workerId: string,
  fencingToken: number,
): Promise<Response> {
  return aiContextService.closeResponse(responseId, userId, workerId, fencingToken);
}

export async function seleccionarIntento(
  input: SelectionCreateInput,
): Promise<Selection> {
  return aiContextService.createSelection(input);
}

export async function getSeleccionActual(
  operationId: string,
): Promise<SelectionCurrent | null> {
  return aiContextService.getSelectionCurrent(operationId);
}

export async function getHistorialSelecciones(
  operationId: string,
): Promise<Selection[]> {
  return aiContextService.getSelectionHistory(operationId);
}

export async function adquirirLease(
  attemptId: string,
  workerId: string,
  leaseTtlSeconds: number = 300,
): Promise<Attempt> {
  return aiContextService.adquirirLease(attemptId, workerId, leaseTtlSeconds);
}

export async function renovarLease(
  attemptId: string,
  workerId: string,
  fencingToken: number,
  leaseTtlSeconds: number = 300,
): Promise<Attempt> {
  return aiContextService.renovarLease(
    attemptId,
    workerId,
    fencingToken,
    leaseTtlSeconds,
  );
}

export async function tomarControlLease(
  attemptId: string,
  workerId: string,
  fencingToken: number,
): Promise<Attempt> {
  return aiContextService.tomarControlLease(
    attemptId,
    workerId,
    fencingToken,
  );
}

export async function cancelarOperacion(
  operationId: string,
  userId: string,
): Promise<void> {
  return aiContextService.cancelarOperacion(operationId, userId);
}

export async function interrumpirOperacion(
  operationId: string,
  workerId: string,
  fencingToken: number,
): Promise<void> {
  return aiContextService.interrumpirOperacion(operationId, workerId, fencingToken);
}

export async function completarOperacion(
  operationId: string,
  workerId: string,
  fencingToken: number,
): Promise<void> {
  return aiContextService.completarOperacion(operationId, workerId, fencingToken);
}
