import { finalizeMarketResearch } from "../repositories/market-research.repository";
import { assertMarketResearchAccessApplication } from "./market-research-access.application";

export async function finalizeMarketResearchApplication(input: {
  researchId: string;
  workspaceId: string;
  userId: string;
  provider: string;
  result: Record<string, unknown>;
  sources: Array<{
    source_url: string;
    title: string;
    publisher?: string | null;
    source_type?: string;
    published_at?: string | null;
    excerpt?: string | null;
  }>;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);
  return finalizeMarketResearch(input);
}
