import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { updateKnowledgeItemRepository } from "../repositories/knowledge.repository";
import type { UpdateKnowledgeItemInput } from "../contracts/knowledge.schema";

export async function updateKnowledgeItemApplication(input: {
  workspaceId: string;
  userId: string;
  request: UpdateKnowledgeItemInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return updateKnowledgeItemRepository(
    {
      ...input.request,
      workspace_id: input.workspaceId,
      user_id: input.userId,
    },
    input.userId
  );
}
