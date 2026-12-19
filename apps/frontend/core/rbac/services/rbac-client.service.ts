import { resolveWorkspacePermissions } from "./rbac-billing.service";

export async function checkFeatureAccess(
  workspaceId: string,
  feature: string
) {
  const permissions =
    await resolveWorkspacePermissions(workspaceId);

  return permissions.features.includes(feature);
}

