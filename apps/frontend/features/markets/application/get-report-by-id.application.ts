import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getReportByIdRepository } from "../repositories/report.repository";
import type { MarketIntelligenceReport } from "../contracts/report.schema";

export async function getReportByIdApplication(input: {
  workspaceId: string;
  userId: string;
  reportId: string;
}): Promise<MarketIntelligenceReport | null> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getReportByIdRepository(input.reportId, input.workspaceId, input.userId);
}
