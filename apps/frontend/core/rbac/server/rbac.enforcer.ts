import type { Plan } from "@/core/billing/types/billing.types";
import {
  getWorkspacePlan as getCanonicalWorkspacePlan,
  getWorkspacePlanAndFeatures,
} from "@/core/billing/services/billing-entitlements.service";
export type ServerPermissions = {
  workspaceId: string;
  plan: Plan;
  features: string[];
};
export async function resolveServerPermissions(
  userId: string,
  workspaceId: string
): Promise<ServerPermissions> {
  const entitlements =
    await getWorkspacePlanAndFeatures(userId, workspaceId);
  return {
    workspaceId,
    plan: entitlements.plan,
    features: entitlements.features,
  };
}
export async function getWorkspacePlan(
  userId: string,
  workspaceId: string
): Promise<Plan> {
  return getCanonicalWorkspacePlan(userId, workspaceId);
}