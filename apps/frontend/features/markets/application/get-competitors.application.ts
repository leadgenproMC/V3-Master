import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getCompetitorsRepository } from "../repositories/competitor.repository";
import type { Competitor } from "../contracts/competitor.schema";

export async function getCompetitorsApplication(input: {
  workspaceId: string;
  userId: string;
}): Promise<Competitor[]> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getCompetitorsRepository(input.workspaceId, input.userId);
}
