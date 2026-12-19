import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getConversationByIdRepository } from "../repositories/conversation.repository";
import type { MarketConversation } from "../contracts/conversation.schema";

export async function getConversationByIdApplication(input: {
  workspaceId: string;
  userId: string;
  conversationId: string;
}): Promise<MarketConversation | null> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getConversationByIdRepository(
    input.conversationId,
    input.workspaceId,
    input.userId
  );
}
