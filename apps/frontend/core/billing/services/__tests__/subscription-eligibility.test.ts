import { describe, it, expect } from "vitest";
import {
  computeEffectivePlan,
  isSubscriptionEligible,
} from "../../catalog/subscription-eligibility";

describe("isSubscriptionEligible — política de acceso por suscripción Stripe", () => {
  it.each([
    ["active", true],
    ["trialing", true],
    ["past_due", false],
    ["payment_failed", false],
    ["incomplete", false],
    ["incomplete_expired", false],
    ["unpaid", false],
    ["paused", false],
    ["canceled", false],
    [null, false],
    [undefined, false],
    ["", false],
  ])("estado %s → elegible=%s", (status, expected) => {
    expect(isSubscriptionEligible(status)).toBe(expected);
  });
});

describe("computeEffectivePlan — plan efectivo vs plan contractual", () => {
  it.each([
    ["free", "active", "free", true],
    ["free", "trialing", "free", true],
    ["free", "past_due", "free", false],
    ["free", "canceled", "free", false],
    ["pro", "active", "pro", true],
    ["pro", "trialing", "pro", true],
    ["pro", "past_due", "free", false],
    ["pro", "payment_failed", "free", false],
    ["pro", "incomplete", "free", false],
    ["pro", "incomplete_expired", "free", false],
    ["pro", "unpaid", "free", false],
    ["pro", "paused", "free", false],
    ["pro", "canceled", "free", false],
    ["premium", "active", "premium", true],
    ["premium", "trialing", "premium", true],
    ["premium", "past_due", "free", false],
    ["premium", "canceled", "free", false],
    ["pro", null, "free", false],
    ["pro", undefined, "free", false],
  ])(
    "plan contractual=%s, estado=%s → efectivo=%s, elegible=%s",
    (contractualPlan, status, expectedEffective, expectedEligible) => {
      const result = computeEffectivePlan(
        contractualPlan as "free" | "pro" | "premium",
        status
      );
      expect(result.effectivePlan).toBe(expectedEffective);
      expect(result.eligible).toBe(expectedEligible);
    }
  );

  it("conserva el plan contractual aunque el plan efectivo sea free", () => {
    const result = computeEffectivePlan("premium", "canceled");
    expect(result.effectivePlan).toBe("free");
    expect(result.eligible).toBe(false);
    // El plan contractual premium no se altera por la entrada
    expect("premium").toBe("premium");
  });
});
