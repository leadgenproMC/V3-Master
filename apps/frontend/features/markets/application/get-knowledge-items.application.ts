import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getKnowledgeItemsRepository } from "../repositories/knowledge.repository";
import type { KnowledgeItem } from "../contracts/knowledge.schema";

export async function getKnowledgeItemsApplication(input: {
  workspaceId: string;
  userId: string;
  visibility?: import("../contracts/knowledge.schema").LibraryVisibility;
  search?: string;
  tag?: string;
}): Promise<KnowledgeItem[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getKnowledgeItemsRepository({
    workspaceId: input.workspaceId,
    userId: input.userId,
    visibility: input.visibility,
    search: input.search,
    tag: input.tag,
  });
}
