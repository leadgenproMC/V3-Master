import { canAccessFeature } from "../engine/feature.access.engine";

export async function assertFeatureAccessOrThrow(
  feature: string,
  ctx: { userId: string; workspaceId: string }
) {
  const result = await canAccessFeature(feature, ctx);

  if (!result.allowed) {
    throw new Error(`RBAC_DENIED:${result.reason}`);
  }

  return true;
}



