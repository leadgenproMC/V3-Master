import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getKnowledgeItemByIdRepository } from "../repositories/knowledge.repository";
import type { KnowledgeItem } from "../contracts/knowledge.schema";

export async function getKnowledgeItemByIdApplication(input: {
  workspaceId: string;
  userId: string;
  itemId: string;
}): Promise<KnowledgeItem | null> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getKnowledgeItemByIdRepository(
    input.itemId,
    input.userId,
    input.workspaceId
  );
}
