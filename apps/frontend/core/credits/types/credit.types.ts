export type CreditPoolType = "organization" | "personal" | "workspace";

export type CreditState = {
  userId: string;
  workspaceId: string;
  poolType: CreditPoolType;
  balance: number;
  cap: number;
};

export type CreditAction =
  | "CREATE_LEAD_JOURNEY"
  | "RESERVE_CREDIT"
  | "CONSUME_CREDIT"
  | "RELEASE_CREDIT"
  | "RESTORE_CREDIT";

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
};
