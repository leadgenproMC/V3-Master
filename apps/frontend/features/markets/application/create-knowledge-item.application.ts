import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createKnowledgeItemRepository } from "../repositories/knowledge.repository";
import type { CreateKnowledgeItemInput } from "../contracts/knowledge.schema";

export async function createKnowledgeItemApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateKnowledgeItemInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createKnowledgeItemRepository(
    {
      ...input.request,
      workspace_id: input.workspaceId,
      user_id: input.userId,
    },
    input.userId
  );
}
