import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getDashboardPanelsRepository } from "../repositories/alerts-panels-collab.repository";
import type { DashboardPanel } from "../contracts/alerts-panels-collaboration.schema";

export async function getDashboardPanelsApplication(input: {
  workspaceId: string;
  userId: string;
}): Promise<DashboardPanel[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getDashboardPanelsRepository(input.workspaceId);
}
