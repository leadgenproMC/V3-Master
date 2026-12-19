import type { Plan, Feature } from "@/core/billing/types/billing.types";
import { PLAN_FEATURE_MAP, hasFeature as catalogHasFeature } from "@/core/billing/catalog/plan-feature.catalog";

export const FEATURE_MATRIX = PLAN_FEATURE_MAP;

export function hasFeature(plan: Plan, feature: Feature): boolean {
  return catalogHasFeature(plan, feature);
}
