// ============================================================
// LeadGenPro V3 - Shared: Workspace Types
// TypeScript types for workspace and organization domain
// ============================================================

export type WorkspaceRole = "owner" | "admin" | "member";

export type WorkspaceType = "personal" | "team" | "organization";

export type WorkspaceStatus = "active" | "suspended" | "inactive";

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  organizationId: string | null;
  ownerId: string;
  tenantType: WorkspaceType;
  plan: string;
  status: WorkspaceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  ownerUserId: string;
  plan: string;
  subscriptionStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceContext {
  workspaceId: string | null;
  workspaceName: string | null;
  organizationId: string | null;
  role: WorkspaceRole | null;
  isOwner: boolean;
  isAdmin: boolean;
  isMember: boolean;
}
