import { writeAuditLog } from "../audit/audit.service";
import { trackFeatureUsage } from "../usage/feature-usage.service";

export function withObservability(feature: string, handler: Function) {
  return async (req: Request, ctx: any, auth: any) => {
    const ip = req.headers.get("x-forwarded-for") || "";
    const userAgent = req.headers.get("user-agent") || "";

    await trackFeatureUsage(auth.workspaceId, auth.userId, feature);

    await writeAuditLog({
      workspaceId: auth.workspaceId,
      userId: auth.userId,
      action: req.method,
      feature,
      ip,
      userAgent,
    });

    return handler(req, ctx, auth);
  };
}


