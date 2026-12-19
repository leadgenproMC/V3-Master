import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createGeoAnalysisRepository } from "../repositories/geo-scenario.repository";
import type { CreateGeoAnalysisInput } from "../contracts/geo-scenario.schema";

export async function createGeoAnalysisApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateGeoAnalysisInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createGeoAnalysisRepository(
    {
      ...input.request,
      workspace_id: input.workspaceId,
      user_id: input.userId,
    },
    input.userId
  );
}
