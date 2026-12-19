import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createCompetitorRepository } from "../repositories/competitor.repository";
import type { CreateCompetitorInput } from "../contracts/competitor.schema";

export async function createCompetitorApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateCompetitorInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createCompetitorRepository({
    ...input.request,
    workspace_id: input.workspaceId,
    user_id: input.userId,
  });
}
