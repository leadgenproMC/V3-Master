/**
 * Configuración pública de precios de suscripción de LeadGenPro V3.
 *
 * Los importes se derivan del catálogo autorizado en
 * core/billing/stripe/stripe.plans.ts (SUBSCRIPTION_PRICE_CATALOG) y se
 * expresan en céntimos de euro para evitar errores de punto flotante.
 *
 * Este archivo es de uso exclusivo del frontend. No contiene claves secretas,
 * Price IDs de Stripe ni configuración de servidor.
 *
 * Reglas de negocio:
 * - Trimestral = 3 × mensual (sin descuento).
 * - Anual = 12 × mensual (sin descuento).
 * - FREE: sin coste.
 * - IVA: no incluido en los importes publicados.
 */

export type SubscriptionInterval = "month" | "quarter" | "year";

export type SubscriptionPrice = {
  amountCents: number;
  currency: string;
};

export type SubscriptionPrices = Record<
  "free" | "pro" | "premium",
  Record<SubscriptionInterval, SubscriptionPrice | null>
>;

export const SUBSCRIPTION_PRICES: SubscriptionPrices = {
  free: {
    month: { amountCents: 0, currency: "EUR" },
    quarter: null,
    year: null,
  },
  pro: {
    month: { amountCents: 32972, currency: "EUR" },
    quarter: { amountCents: 89024, currency: "EUR" },
    year: { amountCents: 395676, currency: "EUR" },
  },
  premium: {
    month: { amountCents: 44997, currency: "EUR" },
    quarter: { amountCents: 121492, currency: "EUR" },
    year: { amountCents: 539964, currency: "EUR" },
  },
} as const;

export function formatPrice(amountCents: number, locale: string): string {
  const amountEur = amountCents / 100;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountEur);
}
