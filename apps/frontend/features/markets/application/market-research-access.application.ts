import { getWorkspaceFeatures } from "@/core/billing/services/billing-entitlements.service";

import { getUser } from "@/core/auth/server/get-user";

export async function hasMarketResearchAccessApplication(
  workspaceId: string,
): Promise<boolean> {
  const user = await getUser();

  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }

  const features = await getWorkspaceFeatures(user.id, workspaceId);
  return features.includes("markets.research");
}

export async function assertMarketResearchAccessApplication(
  workspaceId: string,
): Promise<void> {
  if (!(await hasMarketResearchAccessApplication(workspaceId))) {
    throw new Error("MARKET_RESEARCH_PREMIUM_REQUIRED");
  }
}
