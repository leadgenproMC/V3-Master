import { canAccessFeature } from "./feature-access.service";


export async function assertFeature(
  workspaceId: string,
  feature: string
) {

  const allowed =
    await canAccessFeature(
      feature,
      {
        workspaceId,
      }
    );


  if (!allowed) {
    throw new Error(
      `FEATURE_ACCESS_DENIED:${feature}`
    );
  }


  return true;
}