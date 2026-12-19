/**
 * Evaluación centralizada de elegibilidad de suscripción Stripe.
 *
 * Política obligatoria:
 * - active: Permitido
 * - trialing: Permitido
 * - past_due: Revocado
 * - payment_failed: Revocado
 * - incomplete: Revocado
 * - incomplete_expired: Revocado
 * - unpaid: Revocado
 * - paused: Revocado
 * - canceled: Revocado
 *
 * Una cancelación programada con cancel_at_period_end conserva acceso
 * mientras Stripe mantenga la suscripción en estado activo o trialing.
 * La cancelación efectiva revoca el acceso sin convertir el plan
 * contractual almacenado a FREE.
 */

export type SubscriptionEligibility = {
  eligible: boolean;
  effectivePlan: "free" | "pro" | "premium";
};

/**
 * Estados de Stripe que permiten acceso a funcionalidades de pago.
 */
const ELIGIBLE_STATUSES = new Set(["active", "trialing"]);

/**
 * Determina si un estado de suscripción de Stripe otorga acceso a
 * funcionalidades de pago. No modifica el plan contractual.
 */
export function isSubscriptionEligible(
  subscriptionStatus: string | null | undefined,
): boolean {
  if (!subscriptionStatus) {
    return false;
  }
  return ELIGIBLE_STATUSES.has(subscriptionStatus);
}

/**
 * Calcula el plan efectivo a partir del plan contractual y el estado
 * de la suscripción. Si la suscripción no es elegible, el plan
 * efectivo es "free" pero el plan contractual se conserva sin cambios.
 *
 * Esta es la única función que debe utilizarse para calcular el plan
 * efectivo tanto en el frontend autenticado como en los procesos
 * internos de webhook y recuperación.
 */
export function computeEffectivePlan(
  contractualPlan: "free" | "pro" | "premium",
  subscriptionStatus: string | null | undefined,
): SubscriptionEligibility {
  const eligible = isSubscriptionEligible(subscriptionStatus);
  const effectivePlan: "free" | "pro" | "premium" =
    contractualPlan === "free" || eligible
      ? contractualPlan
      : "free";
  return {
    eligible,
    effectivePlan,
  };
}
