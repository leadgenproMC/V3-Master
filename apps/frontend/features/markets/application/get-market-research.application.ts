import {
  getMarketResearch,
  listMarketResearches,
  listRecentMarketResearchSummaries,
} from "../repositories/market-research.repository";
import { assertMarketResearchAccessApplication } from "./market-research-access.application";

export async function getRecentMarketResearchSummaryApplication(
  workspaceId: string,
  userId: string
) {
  await assertMarketResearchAccessApplication(workspaceId);
  return listRecentMarketResearchSummaries(workspaceId, userId);
}

export function getMarketResearchApplication(input: {
  workspaceId: string;
  userId: string;
  researchId: string;
}): Promise<Awaited<ReturnType<typeof getMarketResearch>>>;
export function getMarketResearchApplication(input: {
  workspaceId: string;
  userId: string;
  researchId?: undefined;
  offset?: number;
}): Promise<Awaited<ReturnType<typeof listMarketResearches>>>;
export async function getMarketResearchApplication(input: {
  workspaceId: string;
  userId: string;
  researchId?: string;
  offset?: number;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  if (input.researchId) {
    return getMarketResearch(input.workspaceId, input.researchId, input.userId);
  }
  return listMarketResearches(input.workspaceId, input.userId, input.offset ?? 0);
}
