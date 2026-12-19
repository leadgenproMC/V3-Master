export type TenantType = "b2b" | "b2c";

export type OwnerType = "organization" | "personal";

export type OrganizationRole =
  | "organization-owner"
  | "organization-admin"
  | "workspace-manager"
  | "team-manager"
  | "sales-manager"
  | "marketing-manager"
  | "member"
  | "viewer";

export type WorkspaceRole =
  | "owner"
  | "admin"
  | "member"
  | "viewer"
  | "workspace-manager"
  | "team-manager"
  | "sales-manager"
  | "marketing-manager";

export type Organization = {
  id: string;
  name: string;
  slug: string | null;
  ownerUserId: string;
  plan: string;
  subscriptionStatus: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type PersonalAccount = {
  id: string;
  userId: string;
  displayName: string | null;
  plan: string;
  subscriptionStatus: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type Team = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type OrganizationMember = {
  id: string;
  organizationId: string;
  userId: string;
  role: OrganizationRole;
  invitedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TeamMember = {
  id: string;
  teamId: string;
  userId: string;
  role: string;
  createdAt: string;
};

export type WorkspaceWithTenant = {
  id: string;
  name: string;
  slug: string | null;
  tenantType: TenantType;
  ownerType: OwnerType;
  ownerId: string;
  ownerName: string;
  role: WorkspaceRole;
  plan: string;
  organizationId: string | null;
  personalAccountId: string | null;
};

export type UserWorkspaces = {
  workspaces: WorkspaceWithTenant[];
  organizations: OrganizationWithRole[];
  personalAccount: PersonalAccount | null;
};

export type OrganizationWithRole = {
  id: string;
  name: string;
  slug: string | null;
  role: OrganizationRole;
  plan: string;
};

export type LeadJourneyStatus =
  | "identified"
  | "reserved"
  | "researching"
  | "planning"
  | "workflow_prepared"
  | "campaign_approved"
  | "completed"
  | "cancelled"
  | "error_restored";

export type LeadJourney = {
  id: string;
  workspaceId: string;
  userId: string;
  prospectId: string;
  prospectName: string | null;
  status: LeadJourneyStatus;
  creditReserved: boolean;
  creditConsumed: boolean;
  creditAmount: number;
  creditConsumedAt: string | null;
  startedAt: string;
  completedAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type CreditPoolType = "organization" | "personal";
