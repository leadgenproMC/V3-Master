export interface FeatureAccessContext {
  userId: string;
  workspaceId: string;
}


export interface FeatureAccessResult {
  allowed: boolean;
  feature: string;
  reason?: string;
  userId: string;
  workspaceId: string;
}


export async function canAccessFeature(
  feature: string,
  ctx: FeatureAccessContext
): Promise<FeatureAccessResult> {


  /*
    Aquí posteriormente conectaremos:

    - RBAC
    - Billing Entitlements
    - Feature Flags
    - Usage Limits
  */


  return {
    allowed: false,
    feature,
    reason: "CLIENT_SIDE_NOT_AUTHORITATIVE",
    userId: ctx.userId,
    workspaceId: ctx.workspaceId,
  };

}


