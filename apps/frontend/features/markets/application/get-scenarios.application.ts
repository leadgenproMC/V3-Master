import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getScenariosRepository } from "../repositories/geo-scenario.repository";
import type { MarketScenarioSimulation } from "../contracts/geo-scenario.schema";

export async function getScenariosApplication(input: {
  workspaceId: string;
  userId: string;
}): Promise<MarketScenarioSimulation[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getScenariosRepository(input.workspaceId, input.userId);
}
