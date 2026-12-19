import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createScenarioRepository } from "../repositories/geo-scenario.repository";
import type { CreateScenarioInput } from "../contracts/geo-scenario.schema";

export async function createScenarioApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateScenarioInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createScenarioRepository(
    {
      ...input.request,
      workspace_id: input.workspaceId,
      user_id: input.userId,
    }
  );
}
