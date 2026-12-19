export type WorkspaceRole =
  | "owner"
  | "admin"
  | "member"
  | "viewer"
  | "workspace-manager"
  | "team-manager"
  | "sales-manager"
  | "marketing-manager";

export type TenantType = "b2b" | "b2c";

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  tenantType: TenantType;
  organizationId: string | null;
  personalAccountId: string | null;
  plan: string;
  subscriptionStatus: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceMember = {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
};
