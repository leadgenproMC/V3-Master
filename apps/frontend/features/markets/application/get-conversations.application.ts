import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getConversationsRepository } from "../repositories/conversation.repository";
import type { MarketConversation } from "../contracts/conversation.schema";

export async function getConversationsApplication(input: {
  workspaceId: string;
  userId: string;
}): Promise<MarketConversation[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getConversationsRepository(input.workspaceId, input.userId);
}
