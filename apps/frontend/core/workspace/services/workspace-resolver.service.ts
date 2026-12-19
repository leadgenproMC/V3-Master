import {
  getWorkspaceContext,
} from "@/lib/workspace/getWorkspaceOrFail";

import type {
  WorkspaceContext,
} from "@/lib/workspace/getWorkspaceOrFail";

export class WorkspaceResolverService {

  static async resolve(
    userId: string,
    workspaceId?: string,
  ): Promise<WorkspaceContext> {

    if (!userId) {
      throw new Error(
        "USER_REQUIRED",
      );
    }

    return getWorkspaceContext(
      userId,
      workspaceId,
    );
  }
}
