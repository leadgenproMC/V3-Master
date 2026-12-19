import {
  getWorkspacePlanAndFeatures,
} from "@/core/billing/services/billing-entitlements.service";
import { getWorkspaceCreditBalanceApplication } from "@/core/credits/application/get-workspace-credit-balance.application";

export interface WorkspaceBillingSummary {
  plan: "free" | "pro" | "premium";
  features: string[];
  credits: number;
}

export async function getWorkspaceBillingSummaryApplication(
  workspaceId: string,
  userId: string,
): Promise<WorkspaceBillingSummary> {
  const { plan, features } =
    await getWorkspacePlanAndFeatures(userId, workspaceId);

  const balance =
    await getWorkspaceCreditBalanceApplication(workspaceId, userId);

  return {
    plan,
    features,
    credits: balance ?? 0,
  };
}
