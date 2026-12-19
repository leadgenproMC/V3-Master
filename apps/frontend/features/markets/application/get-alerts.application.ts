import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getAlertsRepository, markAlertReadRepository } from "../repositories/alerts-panels-collab.repository";
import type { MarketAlert } from "../contracts/alerts-panels-collaboration.schema";

export async function getAlertsApplication(input: {
  workspaceId: string;
  userId: string;
  unreadOnly?: boolean;
}): Promise<MarketAlert[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getAlertsRepository(input.workspaceId, input.unreadOnly);
}

export async function markAlertReadApplication(input: {
  workspaceId: string;
  userId: string;
  alertId: string;
}): Promise<MarketAlert> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return markAlertReadRepository(input.alertId, input.workspaceId);
}
