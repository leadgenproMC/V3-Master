import type {
  Feature,
  Plan,
} from "@/core/billing/types/billing.types";
export const PLAN_FEATURE_MAP: Record<Plan, Feature[]> = {
  free: [
    "dashboard.read",
    "leads.read",
    "ai.generate",
    "markets.research",
  ],
  pro: [
    "dashboard.read",
    "leads.read",
    "leads.write",
    "companies.read",
    "billing.read",
    "ai.generate",
    "markets.research",
  ],
  premium: [
    "dashboard.read",
    "leads.read",
    "leads.write",
    "companies.read",
    "billing.read",
    "billing.write",
    "ai.generate",
    "markets.research",
    "automation.write",
  ],
};
export function isPlan(value: unknown): value is Plan {
  return (
    value === "free" ||
    value === "pro" ||
    value === "premium"
  );
}

export function getPlanFeatures(plan: Plan): Feature[] {
  return PLAN_FEATURE_MAP[plan];
}
export function hasFeature(
  plan: Plan,
  feature: Feature
): boolean {
  return PLAN_FEATURE_MAP[plan].includes(feature);
}
