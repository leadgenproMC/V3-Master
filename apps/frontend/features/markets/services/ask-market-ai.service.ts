"use server";

import {
  analyzeWithAIEngineServer,
} from "@/core/ai-engine/server/ai-engine.server";

import { getUser } from "@/core/auth/server/get-user";

import type {
  ConversationAskInput,
} from "../contracts/conversation.schema";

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
 * market_research. La IA puede investigar, consultar, responder y profundizar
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

  const context: Record<string, unknown> = {
    conversation_id: input.conversation_id,
    research_ids: input.context_research_ids,
  };

  const response =
    await analyzeWithAIEngineServer<{
      answer: string;
      sources: Array<{
        source_url: string;
        title: string;
        excerpt: string;
      }>;
    }>({
      workspace_id: input.workspace_id,
      tenant_type: "b2b",
      owner_type: "organization",
      owner_id: authenticatedUserId,
      capability: "market_conversation",
      question: input.question,
      context,
      language: "es",
    });

  return {
    message: response.result.answer,
    sources: response.result.sources ?? [],
  };
}
