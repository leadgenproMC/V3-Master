import {
  getWorkspacePlanAndFeatures,
} from "@/core/billing/services/billing-entitlements.service";
import { getUser } from "@/core/auth/server/get-user";
export async function getWorkspaceBillingStatus(
  workspaceId: string
) {
  const user = await getUser();
  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }
  const entitlements =
    await getWorkspacePlanAndFeatures(
      user.id,
      workspaceId,
    );
  return {
    plan: entitlements.plan,
    allowedFeatures: entitlements.features,
  };
}