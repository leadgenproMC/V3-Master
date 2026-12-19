import { getWorkspacePlan as getWorkspacePlanFromBilling } from "@/core/billing/services/billing-entitlements.service";

import { getUser } from "@/core/auth/server/get-user";

export async function getWorkspacePlan(workspaceId: string) {
  const user = await getUser();

  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }

  return getWorkspacePlanFromBilling(user.id, workspaceId);
}
