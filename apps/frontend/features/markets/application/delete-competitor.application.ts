import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { deleteCompetitorRepository } from "../repositories/competitor.repository";

export async function deleteCompetitorApplication(input: {
  workspaceId: string;
  userId: string;
  competitorId: string;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return deleteCompetitorRepository(
    input.competitorId,
    input.workspaceId,
    input.userId
  );
}
