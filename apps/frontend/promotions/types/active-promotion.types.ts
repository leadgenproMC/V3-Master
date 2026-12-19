export interface ActivePromotion {
  eligible: boolean;
  id?: string;
  code?: string;
  rank?: number;
  monthlyCredits?: number;
  durationMonths?: number;
  startedAt?: string;
  expiresAt?: string | null;
}
