import { retryMarketResearchCompletion } from "../repositories/market-research.repository";
import { assertMarketResearchAccessApplication } from "./market-research-access.application";

export async function retryMarketResearchApplication(input: {
  researchId: string;
  workspaceId: string;
  userId: string;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);
  return retryMarketResearchCompletion(input);
}
