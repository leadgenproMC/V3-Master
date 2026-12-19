import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { updateCompetitorRepository } from "../repositories/competitor.repository";
import type { UpdateCompetitorInput } from "../contracts/competitor.schema";

export async function updateCompetitorApplication(input: {
  workspaceId: string;
  userId: string;
  request: UpdateCompetitorInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return updateCompetitorRepository({
    ...input.request,
    workspace_id: input.workspaceId,
    user_id: input.userId,
  });
}
