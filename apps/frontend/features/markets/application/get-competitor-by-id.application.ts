import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { getCompetitorByIdRepository } from "../repositories/competitor.repository";
import type { Competitor } from "../contracts/competitor.schema";

export async function getCompetitorByIdApplication(input: {
  workspaceId: string;
  userId: string;
  competitorId: string;
}): Promise<Competitor | null> {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return getCompetitorByIdRepository(
    input.competitorId,
    input.workspaceId,
    input.userId
  );
}
