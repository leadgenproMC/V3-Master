/**
 * Funciones puras del webhook de Stripe, extraídas para pruebas unitarias.
 * No importan módulos de Next.js ni Supabase.
 */

import Stripe from "stripe";

import {
  STRIPE_PRICE_IDS,
  SUBSCRIPTION_PRICE_CATALOG,
  type PriceIdKey,
  getStripePriceIds,
} from "../../../../core/billing/stripe/stripe.plans";

/**
 * Determina si se debe omitir una actualización de estado para evitar que
 * un evento obsoleto sobrescriba un estado contractual más reciente.
 *
 * Reglas de transición:
 * - Una vez cancelada ("canceled"), nunca reactivar automáticamente a otro estado.
 *   La cancelación es un estado terminal desde la perspectiva de protección contra
 *   eventos fuera de orden.
 * - Todas las demás transiciones se permiten: active→past_due, past_due→active,
 *   active→canceled, past_due→canceled, etc.
 *
 * Nota: sin marcas temporales en la firma de la función, no se puede distinguir
 * un evento antiguo de uno reciente. La protección completa contra eventos fuera
 * de orden requiere comparar timestamps de Stripe (por ejemplo,
 * current_period_end) en los handlers individuales.
 */
export function shouldSkipStatusUpdate(
  currentStatus: string | null | undefined,
  newStatus: string
): boolean {
  if (!currentStatus) {
    return false;
  }
  // Una vez cancelada, nunca reactivar automáticamente
  if (currentStatus === "canceled" && newStatus !== "canceled") {
    return true;
  }
  return false;
}

/**
 * Valida que el Price ID de Stripe (obtenido de los objetos del servidor,
 * no de metadata) coincida con uno de los Price IDs configurados en el sistema.
 *
 * @param stripePriceId - ID de precio de Stripe desde session.line_items[].price.id
 */
export function validateSubscriptionPriceIds(
  stripePriceId: string | undefined
): boolean {
  if (!stripePriceId) {
    return false;
  }
  return Object.values(STRIPE_PRICE_IDS).some(id => id === stripePriceId);
}

/**
 * Valida que el Price ID, importe y moneda de una suscripción coincidan
 * con el catálogo autorizado.
 *
 * @param stripePriceId - ID de precio de Stripe desde line_items
 * @param amountCents - Importe en centavos cobrado por Stripe
 * @param currency - Moneda cobrada por Stripe
 * @returns Resultado de validación con priceIdKey si es válida
 */
export function validateSubscriptionAmount(
  stripePriceId: string | undefined,
  amountCents: number | undefined,
  currency: string | undefined
): { valid: boolean; priceIdKey?: PriceIdKey; error?: string } {
  if (!stripePriceId) {
    return { valid: false, error: "MISSING_PRICE_ID" };
  }

  // Leer Price IDs en cada llamada para permitir pruebas con configuración controlada
  const stripePriceIds = getStripePriceIds();

  // Buscar qué PriceIdKey mapea a este Stripe Price ID
  let priceIdKey: PriceIdKey | undefined;
  for (const [key, value] of Object.entries(stripePriceIds)) {
    if (value === stripePriceId) {
      priceIdKey = key as PriceIdKey;
      break;
    }
  }

  if (!priceIdKey) {
    return { valid: false, error: "UNAUTHORIZED_PRICE_ID" };
  }

  const catalog = SUBSCRIPTION_PRICE_CATALOG[priceIdKey];
  if (!catalog || catalog.amountCents === 0) {
    return { valid: false, priceIdKey, error: "PRICE_NOT_CONFIGURED" };
  }

  if (amountCents === undefined || amountCents !== catalog.amountCents) {
    return {
      valid: false,
      priceIdKey,
      error: "AMOUNT_MISMATCH",
    };
  }

  if (currency && currency.toUpperCase() !== catalog.currency.toUpperCase()) {
    return { valid: false, priceIdKey, error: "CURRENCY_MISMATCH" };
  }

  return { valid: true, priceIdKey };
}

/**
 * Valida todas las líneas de una invoice contra el catálogo autorizado.
 *
 * @param lineItems - Líneas de la invoice de Stripe
 * @returns Resultado con el importe total esperado y errores si los hay
 */
export function validateInvoiceLineItems(
  lineItems: Array<{
    price?: { id: string | null };
    amount?: number;
    currency?: string;
  } | undefined>
): {
  valid: boolean;
  totalExpectedAmountCents: number;
  errors: Array<{ lineIndex: number; error: string }>;
} {
  let totalExpectedAmountCents = 0;
  const errors: Array<{ lineIndex: number; error: string }> = [];
  let hasValidLine = false;

  lineItems.forEach((item, index) => {
    if (!item || !item.price?.id) {
      errors.push({ lineIndex: index, error: "MISSING_PRICE_ID" });
      return;
    }

    const validation = validateSubscriptionAmount(
      item.price.id,
      item.amount,
      item.currency
    );

    if (!validation.valid) {
      errors.push({ lineIndex: index, error: validation.error ?? "" });
    } else {
      hasValidLine = true;
      if (validation.priceIdKey) {
        const catalog = SUBSCRIPTION_PRICE_CATALOG[validation.priceIdKey];
        if (catalog) {
          totalExpectedAmountCents += catalog.amountCents;
        }
      }
    }
  });

  return {
    valid: hasValidLine && errors.length === 0,
    totalExpectedAmountCents,
    errors,
  };
}

/**
 * Obtiene el identificador estable de la operación financiera desde el evento.
 * Prioriza PaymentIntent o Invoice ID (datos de Stripe, servidor),
 * nunca event.id (identificador del webhook).
 */
export function getFinancialOperationId(
  eventType: string,
  session: Stripe.Checkout.Session,
  invoice?: Stripe.Invoice
): string | null {
  if (eventType.startsWith("invoice.")) {
    return (invoice as any)?.payment_intent || invoice?.id || null;
  }
  // Checkout sessions: usar payment_intent si existe
  const paymentIntent = (session as any).payment_intent;
  if (paymentIntent && typeof paymentIntent === "string") {
    return paymentIntent;
  }
  return null;
}

/**
 * Extrae de forma segura un ID de Stripe de un valor que puede ser:
 * - un string (ID directo, ej. "cus_123")
 * - un objeto expandido de Stripe (ej. { id: "cus_123", ... })
 * - null / undefined
 *
 * Nunca convierte directamente un objeto expandido a string.
 */
export function safeStripeId(
  value: string | { id?: string | null } | null | undefined,
): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string") {
    return value;
  }
  return value.id ?? null;
}

/**
 * Extrae de forma segura el ID de PaymentIntent de una Checkout Session.
 * Stripe puede devolverlo como string o como objeto expandido.
 */
export function safeGetPaymentIntentId(
  session: Stripe.Checkout.Session,
): string | null {
  const pi = (session as any).payment_intent;
  if (pi === null || pi === undefined) {
    return null;
  }
  if (typeof pi === "string") {
    return pi;
  }
  return pi.id ?? null;
}

/**
 * Extrae de forma segura el ID de Subscription de una Checkout Session.
 */
export function safeGetSubscriptionId(
  session: Stripe.Checkout.Session,
): string | null {
  const sub = (session as any).subscription;
  if (sub === null || sub === undefined) {
    return null;
  }
  if (typeof sub === "string") {
    return sub;
  }
  return sub.id ?? null;
}

/**
 * Extrae de forma segura el ID de Customer de una Checkout Session.
 */
export function safeGetCustomerId(
  session: Stripe.Checkout.Session,
): string | null {
  return safeStripeId((session as any).customer);
}

/**
 * Extrae de forma segura el ID de Customer de un PaymentIntent.
 */
export function safeGetPaymentIntentCustomerId(
  paymentIntent: Stripe.PaymentIntent,
): string | null {
  return safeStripeId((paymentIntent as any).customer);
}

/**
 * Extrae de forma segura el ID de Subscription de un Invoice.
 */
export function safeGetInvoiceSubscriptionId(
  invoice: Stripe.Invoice,
): string | null {
  return safeStripeId((invoice as any).subscription);
}

/**
 * Extrae de forma segura el ID de Customer de un Invoice.
 */
export function safeGetInvoiceCustomerId(
  invoice: Stripe.Invoice,
): string | null {
  return safeStripeId((invoice as any).customer);
}

/**
 * Determina si un evento de Stripe es obsoleto comparando su marca de tiempo
 * con la última actualización del registro de billing.
 *
 * @param eventCreated - Marca de tiempo Unix del evento (segundos)
 * @param recordUpdatedAt - Marca de tiempo del registro en la base de datos
 * @returns true si el evento es igual o más antiguo que el registro
 */
export function isEventStale(
  eventCreated: number | undefined,
  recordUpdatedAt: string | null | undefined
): boolean {
  if (!eventCreated || !recordUpdatedAt) {
    return false; // No se puede determinar, permitir procesamiento
  }
  const eventTime = new Date(eventCreated * 1000).getTime();
  const recordTime = new Date(recordUpdatedAt).getTime();
  // Si el evento es igual o más antiguo que el registro, es obsoleto
  return eventTime <= recordTime;
}
