"use client";

import type { WorkspaceRole } from "@/types/workspace.types";
import { can } from "./permissions";

export function usePermission() {
  /**
   * TODO:
   * Sustituir por el rol real obtenido desde
   * workspace_members cuando finalice la integración
   * del Workspace Resolver.
   */
  const role: WorkspaceRole = "member";

  return {
    canAccess: (
      resource: Parameters<typeof can>[1],
      action: Parameters<typeof can>[2]
    ) => can(role, resource, action),
  };
}

