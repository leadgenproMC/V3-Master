import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { deleteConversationRepository } from "../repositories/conversation.repository";

export async function deleteConversationApplication(input: {
  workspaceId: string;
  userId: string;
  conversationId: string;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return deleteConversationRepository(
    input.conversationId,
    input.workspaceId,
    input.userId
  );
}
