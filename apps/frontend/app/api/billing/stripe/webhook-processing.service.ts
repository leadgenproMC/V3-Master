/**
 * Servicios compartidos de procesamiento de webhooks de Stripe.
 *
 * Contiene funciones de utilidad (type guards, validación de asociación,
 * comprobación de idempotencia financiera) utilizadas tanto por el webhook
 * principal (`app/api/billing/stripe/webhook/route.ts`) como por el servicio
 * de recuperación (`core/billing/services/stripe-webhook-recovery.service.ts`).
 *
 * Extraer estas funciones a un módulo compartido evita duplicación y
 * garantiza que ambos caminos de procesamiento usen la misma lógica.
 */

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import Stripe from "stripe";

/**
 * Determina si un objeto de evento es una sesión de Checkout de Stripe.
 */
export function isCheckoutSession(
  value: unknown
): value is Stripe.Checkout.Session {
  return (
    typeof value === "object" &&
    value !== null &&
    "metadata" in value &&
    "mode" in value
  );
}

/**
 * Determina si un objeto de evento es una Suscripción de Stripe.
 */
export function isSubscriptionObject(
  value: unknown
): value is Stripe.Subscription {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    "status" in value &&
    "cancel_at_period_end" in value
  );
}

/**
 * Determina si un objeto de evento es una Invoice de Stripe.
 */
export function isInvoiceObject(value: unknown): value is Stripe.Invoice {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    "amount_paid" in value &&
    "subscription" in value
  );
}

/**
 * Type guard: verifica que un objeto sea una Suscripción activa de Stripe.
 */
export function isSubscriptionActive(
  subscription: Stripe.Subscription | string | null | undefined
): subscription is Stripe.Subscription {
  return (
    subscription !== null &&
    subscription !== undefined &&
    typeof subscription === "object" &&
    "status" in subscription &&
    subscription.status === "active"
  );
}

/**
 * Verifica que una sesión de Checkout tenga el pago confirmado.
 */
export function isPaymentConfirmed(session: Stripe.Checkout.Session): boolean {
  return (
    session.status === "complete" &&
    session.payment_status === "paid"
  );
}

/**
 * Verifica si una sesión de Checkout corresponde a una compra de pack de créditos.
 */
export function isCreditPackSession(session: Stripe.Checkout.Session): boolean {
  return (
    session.mode === "payment" &&
    typeof session.metadata?.creditPackId === "string"
  );
}

/**
 * Verifica que el workspace, el customer de Stripe y la suscripción
 * (cuando corresponde) pertenecen a la misma relación registrada.
 */
export async function verifyWorkspaceAssociation({
  workspaceId,
  customerId,
  subscriptionId,
}: {
  workspaceId: string;
  customerId?: string | null;
  subscriptionId?: string | null;
}): Promise<{
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  currentStatus: string | null;
  updatedAt: string | null;
  associationVerified: boolean;
}> {
  const db = createSupabaseAdmin();

  // Primero intentar localizar el workspace por customer de Stripe
  // (relación interna confiable, no por metadata del cliente).
  let billing;
  let billingError;
  let customerIdFromDb: string | null = null;

  if (customerId) {
    const result = await db
      .from("workspace_billing")
      .select("workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();

    billingError = result.error;
    billing = result.data;
    if (billing) {
      customerIdFromDb = billing.stripe_customer_id;

      // No sobrescribir silenciosamente el workspace recibido con el
      // resuelto por customerId. Comparar explícitamente y rechazar
      // discrepancias para mantener el aislamiento entre workspaces.
      if (billing.workspace_id !== workspaceId) {
        throw new Error("WORKSPACE_WORKSPACE_MISMATCH");
      }
    }
  }

  // Si no se encontró por customer, usar workspace_id de metadata
  // (solo válido para checkout inicial sin customer aún registrado)
  if (!billing) {
    const result = await db
      .from("workspace_billing")
      .select("workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at")
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    billingError = result.error;
    billing = result.data;
  }

  if (billingError || !billing) {
    throw new Error("WORKSPACE_BILLING_NOT_FOUND");
  }

  const associationVerified = !!customerIdFromDb;

  // Si el evento trae customer y existe en DB, debe coincidir
  if (customerId && billing.stripe_customer_id && billing.stripe_customer_id !== customerId) {
    throw new Error("WORKSPACE_CUSTOMER_MISMATCH");
  }

  // Si el evento trae subscription y existe en DB, debe coincidir
  if (subscriptionId && billing.stripe_subscription_id && billing.stripe_subscription_id !== subscriptionId) {
    throw new Error("WORKSPACE_SUBSCRIPTION_MISMATCH");
  }

  return {
    stripeCustomerId: billing.stripe_customer_id ?? null,
    stripeSubscriptionId: billing.stripe_subscription_id ?? null,
    currentStatus: billing.subscription_status ?? null,
    updatedAt: billing.updated_at ?? null,
    associationVerified,
  };
}

/**
 * La tabla revenue_transactions no existe en el esquema remoto de Supabase.
 * La idempotencia financiera se gestiona mediante:
 * - Para packs de créditos: tabla credit_purchases con idempotency_key
 * - Para suscripciones: estado de Stripe Subscription + workspace_billing
 *
 * No existe función de comprobación de revenue_transactions.
 * Todas las verificaciones de idempotencia usan los registros reales existentes.
 */
