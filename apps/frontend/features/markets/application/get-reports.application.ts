import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getReportsRepository } from "../repositories/report.repository";
import type { MarketIntelligenceReport } from "../contracts/report.schema";

export async function getReportsApplication(input: {
  workspaceId: string;
  userId: string;
}): Promise<MarketIntelligenceReport[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getReportsRepository(input.workspaceId, input.userId);
}
