import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createConversationRepository } from "../repositories/conversation.repository";
import type { CreateConversationInput } from "../contracts/conversation.schema";

export async function createConversationApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateConversationInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createConversationRepository({
    ...input.request,
    workspace_id: input.workspaceId,
    user_id: input.userId,
  });
}
