import type { Plan } from "@/core/billing/types/billing.types";

const PLAN_ORDER: Plan[] = [
  "free",
  "pro",
  "premium",
];

export function getNextPlan(
  current: Plan
): Plan | null {

  const index = PLAN_ORDER.indexOf(current);

  return PLAN_ORDER[index + 1] ?? null;
}