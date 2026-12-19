// ============================================================
// LeadGenPro V3 - Shared: Credit Types
// TypeScript types for credit domain
// ============================================================

export type CreditPoolType = "personal" | "workspace" | "organization";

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

export type CreditBalanceSummary = {
  balance: number;
  initialCredits: number;
  promotionalCredits: number;
  purchasedCredits: number;
  dailyCredits: number;
  dailyCreditsTotal: number;
  spendableBalance: number;
  gapNoReconciliado: number;
  nextDailyGrantDate: string | null;
  nextPromotionGrantDate: string | null;
  nextPromotionAmount: number | null;
};

export type CreditSource = {
  source_type: string;
  granted_total: number;
  available_balance: number;
};

export type PromotionGrant = {
  eligible: boolean;
  id: string | null;
  code: string | null;
  name: string | null;
  promotionRank: number | null;
  monthlyCredits: number | null;
  durationMonths: number | null;
  startedAt: string | null;
  expiresAt: string | null;
  monthsGranted: number | null;
  nextGrantDate: string | null;
  nextGrantAmount: number | null;
};
