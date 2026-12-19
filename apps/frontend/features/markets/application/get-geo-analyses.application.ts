import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getGeoAnalysesRepository } from "../repositories/geo-scenario.repository";
import type { MarketGeoAnalysis } from "../contracts/geo-scenario.schema";

export async function getGeoAnalysesApplication(input: {
  workspaceId: string;
  userId: string;
}): Promise<MarketGeoAnalysis[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getGeoAnalysesRepository(input.workspaceId, input.userId);
}
