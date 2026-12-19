import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { deleteKnowledgeItemRepository } from "../repositories/knowledge.repository";

export async function deleteKnowledgeItemApplication(input: {
  workspaceId: string;
  userId: string;
  itemId: string;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return deleteKnowledgeItemRepository(
    input.itemId,
    input.userId
  );
}
