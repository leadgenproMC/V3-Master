"use server";

import { getWorkspaceFeatureFlags } from "./feature-flags.service";
import { resolveWorkspacePermissions } from "@/core/rbac/services/rbac-billing.service";


export type FeatureContext = {
  workspaceId: string;
};


export async function canAccessFeature(
  feature: string,
  context: FeatureContext
) {

  const permissions =
    await resolveWorkspacePermissions(
      context.workspaceId
    );


  const flags =
    await getWorkspaceFeatureFlags(
      context.workspaceId
    );


  const flagEnabled =
    flags.some(
      (flag) =>
        flag.feature_key === feature &&
        flag.enabled === true
    );


  return (
    permissions.features.includes(feature) &&
    flagEnabled
  );
}