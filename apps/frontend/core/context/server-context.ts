import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  WorkspaceResolverService,
} from "@/core/workspace/services/workspace-resolver.service";

export interface ServerContext {

  userId: string;

  workspaceId: string;

  role: string;

  requestId: string;

}

export async function getServerContext(
  workspaceId?: string,
  requestId?: string,
): Promise<ServerContext> {

  const supabase =
    await createSupabaseServerClient();

  const {
    data: {
      user,
    },
  } =
    await supabase.auth.getUser();

  if (!user) {
    throw new Error(
      "UNAUTHENTICATED",
    );
  }

  const workspace =
    await WorkspaceResolverService.resolve(
      user.id,
      workspaceId,
    );

  // Validar formato de requestId (UUID v4)
  const resolvedRequestId =
    requestId ?? crypto.randomUUID();
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(resolvedRequestId)) {
    throw new Error("INVALID_REQUEST_ID");
  }

  return {

    userId:
      user.id,

    workspaceId:
      workspace.workspaceId,

    role:
      workspace.role,

    requestId:
      resolvedRequestId,

  };

}
