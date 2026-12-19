import {
  getServerContext,
  type ServerContext,
} from "@/core/context/server-context";

import {
  resolveServerPermissions,
} from "./rbac.enforcer";


export function withRBAC(
  permission: string,
  handler: (
    req: Request,
    params: unknown,
    context: ServerContext
  ) => Promise<Response>
) {


  return async (
    req: Request,
    params?: unknown
  ) => {


    const context =
      await getServerContext();



    const permissions =
      await resolveServerPermissions(
        context.userId,
        context.workspaceId,
      );



    const allowed =
      permissions.features.includes(
        permission
      );



    if (!allowed) {

      return Response.json(
        {
          error:
            "FORBIDDEN",
        },
        {
          status: 403,
        }
      );

    }



    return handler(
      req,
      params,
      context
    );

  };

}