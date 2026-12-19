import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createDashboardPanelRepository } from "../repositories/alerts-panels-collab.repository";
import type { CreateDashboardPanelInput } from "../contracts/alerts-panels-collaboration.schema";

export async function createDashboardPanelApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateDashboardPanelInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createDashboardPanelRepository({
    ...input.request,
    workspace_id: input.workspaceId,
    user_id: input.userId,
  });
}
