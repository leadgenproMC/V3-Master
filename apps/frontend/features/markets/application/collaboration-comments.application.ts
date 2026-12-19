import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createCollaborationCommentRepository, getCollaborationCommentsRepository } from "../repositories/alerts-panels-collab.repository";
import type { CreateCollaborationCommentInput } from "../contracts/alerts-panels-collaboration.schema";
import type { CollaborationComment } from "../contracts/alerts-panels-collaboration.schema";

export async function createCollaborationCommentApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateCollaborationCommentInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createCollaborationCommentRepository({
    ...input.request,
    workspace_id: input.workspaceId,
    user_id: input.userId,
  });
}

export async function getCollaborationCommentsApplication(input: {
  workspaceId: string;
  userId: string;
  entityType: string;
  entityId: string;
}): Promise<CollaborationComment[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getCollaborationCommentsRepository({
    entityType: input.entityType,
    entityId: input.entityId,
    workspaceId: input.workspaceId,
  });
}
