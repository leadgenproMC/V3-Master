import {
  getWorkspaceFeatures,
} from "@/core/billing/services/billing-entitlements.service";

import { getUser } from "@/core/auth/server/get-user";


export async function resolveWorkspacePermissions(
  workspaceId: string
) {

  const user = await getUser();

  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }

  const features =
    await getWorkspaceFeatures(user.id, workspaceId);


  return {
    workspaceId,
    features,
  };
}

export function assertFeatureAccess(
  permissions: any,
  feature: string
) {
  const allowed = permissions.features;

  if (!allowed) {
    throw new Error("RBAC_DENIED_NO_FEATURES");
  }

  if (!allowed.includes(feature)) {
    throw new Error(`RBAC_DENIED_${feature}`);
  }
}
