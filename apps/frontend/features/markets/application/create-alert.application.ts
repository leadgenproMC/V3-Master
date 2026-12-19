import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createAlertRepository } from "../repositories/alerts-panels-collab.repository";
import type { CreateAlertInput } from "../contracts/alerts-panels-collaboration.schema";

export async function createAlertApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateAlertInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createAlertRepository({
    ...input.request,
    workspace_id: input.workspaceId,
    user_id: input.userId,
  });
}
