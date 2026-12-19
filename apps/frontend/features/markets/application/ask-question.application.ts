import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createConversationRepository, createMessageRepository } from "../repositories/conversation.repository";
import { askMarketAI } from "../services/ask-market-ai.service";
import type { CreateMessageInput } from "../contracts/conversation.schema";

export async function askQuestionApplication(input: {
  workspaceId: string;
  userId: string;
  conversationId?: string;
  question: string;
  contextResearchIds?: string[];
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  let conversationId = input.conversationId;

  // Si no hay conversación, crear una nueva
  if (!conversationId) {
    const conversation =
      await createConversationRepository({
        workspace_id: input.workspaceId,
        user_id: input.userId,
        title: input.question.slice(0, 80),
      });

    conversationId = conversation.id;
  }

  if (!conversationId) {
    throw new Error("CONVERSATION_CREATE_FAILED");
  }

  // Guardar mensaje del usuario
  const userMessage =
    await createMessageRepository({
      conversation_id: conversationId!,
      user_id: input.userId,
      role: "user",
      content: input.question,
      sources: [],
      workspace_id: input.workspaceId,
    });

  // Preguntar al IA Engine
  const aiResponse =
    await askMarketAI({
      workspace_id: input.workspaceId,
      user_id: input.userId,
      conversation_id: conversationId!,
      question: input.question,
      context_research_ids: input.contextResearchIds ?? [],
    });

  // Guardar respuesta de la IA
  const assistantMessage =
    await createMessageRepository({
      conversation_id: conversationId,
      user_id: input.userId,
      role: "assistant",
      content: aiResponse.message,
      sources: aiResponse.sources,
      workspace_id: input.workspaceId,
    });

  return {
    conversationId,
    userMessage,
    assistantMessage,
  };
}
