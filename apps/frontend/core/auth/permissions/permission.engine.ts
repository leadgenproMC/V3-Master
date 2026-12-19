import type { WorkspaceRole } from "@/types/workspace.types";

export type Permission =
  | "workspace.read"
  | "workspace.write"
  | "workspace.delete";

const rolePermissions: Record<WorkspaceRole, Permission[]> = {
  owner: ["workspace.read", "workspace.write", "workspace.delete"],
  admin: ["workspace.read", "workspace.write"],
  member: ["workspace.read"],
  viewer: ["workspace.read"],
  "workspace-manager": ["workspace.read", "workspace.write"],
  "team-manager": ["workspace.read", "workspace.write"],
  "sales-manager": ["workspace.read", "workspace.write"],
  "marketing-manager": ["workspace.read", "workspace.write"],
};

export function hasPermission(
  role: WorkspaceRole,
  permission: Permission
): boolean {
  return rolePermissions[role].includes(permission);
}


