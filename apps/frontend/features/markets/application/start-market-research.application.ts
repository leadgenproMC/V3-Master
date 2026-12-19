import type { StartMarketResearchInput } from "../contracts/market-research.schema";
import { createMarketResearchRequest } from "../repositories/market-research.repository";
import { normalizeMarketResearchInput } from "../services/normalize-market-research.service";
import { assertMarketResearchAccessApplication } from "./market-research-access.application";

export async function startMarketResearchApplication(input: {
  workspaceId: string;
  userId: string;
  request: StartMarketResearchInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createMarketResearchRequest({
    workspaceId: input.workspaceId,
    userId: input.userId,
    idempotencyKey: input.request.idempotencyKey,
    normalized: normalizeMarketResearchInput(input.request),
  });
}
