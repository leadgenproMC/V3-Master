import { cancelMarketResearch } from "../repositories/market-research.repository";
import { assertMarketResearchAccessApplication } from "./market-research-access.application";

export async function cancelMarketResearchApplication(input: {
  researchId: string;
  workspaceId: string;
  userId: string;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);
  return cancelMarketResearch(input);
}
