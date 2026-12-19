export type Permission =
  | "workspace.read"
  | "workspace.write"
  | "workspace.delete"
  | "admin.access";

type Role = "owner" | "admin" | "member";

const rolePermissions: Record<Role, Permission[]> = {
  owner: ["workspace.read", "workspace.write", "workspace.delete", "admin.access"],
  admin: ["workspace.read", "workspace.write"],
  member: ["workspace.read"],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return rolePermissions[role].includes(permission);
}


