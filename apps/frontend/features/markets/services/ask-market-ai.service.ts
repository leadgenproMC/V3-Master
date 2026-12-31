"use server";

import {
  analyzeWithAIEngineServer,
} from "@/core/ai-engine/server/ai-engine.server";

import { getUser } from "@/core/auth/server/get-user";

import {
  getWorkspaceTenantInfo,
} from "@/core/tenant/services/tenant.service";

import {
  getWorkspaceContext,
} from "@/lib/workspace/getWorkspaceOrFail";

import {
  AIContextService,
  type RecoverAIContextInput,
  type RecoveredAIContext,
} from "@/core/ai-engine/persistence/service";

import type {
  ConversationAskInput,
} from "../contracts/conversation.schema";
import { MarketConversationResultSchema } from "@/core/ai-engine/contracts/market-conversation.contract";

export interface ConversationAskResponse {
  message: string;
  sources: Array<{
    source_url: string;
    title: string;
    excerpt: string;
  }>;
}

/**
 * Envía una pregunta al IA Engine sobre mercados usando la capacidad
 * market_conversation. La IA puede investigar, consultar, responder y profundizar
 * mediante lenguaje natural sobre los datos de mercados del workspace.
 */
export async function askMarketAI(
  input: ConversationAskInput
): Promise<ConversationAskResponse> {
  const user = await getUser();
  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }
  const authenticatedUserId = user.id;

  // Validar membresía del usuario en el workspace solicitado
  await getWorkspaceContext(authenticatedUserId, input.workspace_id);

  // Derivar el contexto de tenant desde el workspace real (no hardcodeado)
  const tenantInfo = await getWorkspaceTenantInfo(input.workspace_id);

  const previousContextInput: RecoverAIContextInput = {
    workspaceId: input.workspace_id,
    userId: authenticatedUserId,
    domain: "markets",
    capability: "market_conversation",
    limit: 1,
  };

  let previousContext: RecoveredAIContext = { records: [], total: 0 };

  try {
    const recovered = await AIContextService.recoverContext(
      previousContextInput,
    );
    previousContext = recovered;
  } catch (recoverError) {
    previousContext = { records: [], total: 0 };
    console.error(
      "AI_CONTEXT_RECOVERY_FAILED",
      recoverError instanceof Error ? recoverError.message : String(recoverError)
    );
  }

  const context: Record<string, unknown> = {
    conversation_id: input.conversation_id,
    research_ids: input.context_research_ids,
    previous_ai_context:
      previousContext.records.length > 0
        ? previousContext.records[0].result
        : null,
  };

  const marketResponse =
    await analyzeWithAIEngineServer<{
      answer: string;
      sources: Array<{
        source_url: string;
        title: string;
        excerpt: string;
      }>;
    }>({
      workspace_id: input.workspace_id,
      tenant_type: tenantInfo.tenantType,
      owner_type: tenantInfo.ownerType,
      owner_id: tenantInfo.ownerId,
      capability: "market_conversation",
      question: input.question,
      context,
      language: "es",
    });

  const validatedResult = MarketConversationResultSchema.parse(marketResponse.result);

  return {
    message: validatedResult.answer,
    sources: validatedResult.sources ?? [],
  };
}
