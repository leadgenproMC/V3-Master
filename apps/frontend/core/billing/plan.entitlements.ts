import type { Plan, Feature } from "@/core/billing/types/billing.types";
import { PLAN_FEATURE_MAP } from "@/core/billing/catalog/plan-feature.catalog";

export const PLAN_FEATURES = PLAN_FEATURE_MAP;

export function getPlanFeatures(plan: Plan): Feature[] {
  return PLAN_FEATURE_MAP[plan];
}
