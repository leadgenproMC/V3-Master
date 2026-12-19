export type PromotionType =
  | "credits"
  | "discount"
  | "announcement"
  | "event";


export interface PromotionDefinition {

  code: string;

  type: PromotionType;


  eyebrow: string;

  title: string;

  description: string;


  primaryLabel?: string;


  active: boolean;


  startsAt?: string;

  endsAt?: string;


  priority?: number;


  dismissible?: boolean;


  metadata?: Record<string, unknown>;

}

export interface UserPromotionEntitlement {

  id: string;

  user_id: string;

  workspace_id: string;

  promotion_code: string;

  promotion_rank: number | null;

  monthly_credits: number;

  duration_months: number;

  started_at: string | null;

  expires_at: string | null;

}


export interface UserPromotionGrant {

  id: string;

  promotion_entitlement_id: string;

  grant_month: string;

  credits: number;

  granted_at: string | null;

}


export interface UserPromotionEligibility {

  id: string;

  user_id: string;

  promotion_code: string;

  status: "pending" | "granted" | "exhausted" | "inactive" | "not_found";

  reason: string | null;

  created_at: string;

  updated_at: string;

}

