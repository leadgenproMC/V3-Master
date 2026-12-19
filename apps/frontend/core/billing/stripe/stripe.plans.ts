export const STRIPE_PLAN_MAP: Record<string, "free" | "pro" | "premium"> = {
  price_free: "free",
  price_pro: "pro",
  price_premium: "premium",
};

export type PriceInterval = "month" | "quarter" | "year";

export type PriceIdKey = `${"pro" | "premium"}-${PriceInterval}`;

export type PriceInfo = {
  amountCents: number;
  currency: string;
};

export const STRIPE_PRICE_IDS: Record<PriceIdKey, string> = {
  "pro-month": process.env.STRIPE_PRICE_PRO_MONTH || "",
  "pro-quarter": process.env.STRIPE_PRICE_PRO_QUARTER || "",
  "pro-year": process.env.STRIPE_PRICE_PRO_YEAR || "",
  "premium-month": process.env.STRIPE_PRICE_PREMIUM_MONTH || "",
  "premium-quarter": process.env.STRIPE_PRICE_PREMIUM_QUARTER || "",
  "premium-year": process.env.STRIPE_PRICE_PREMIUM_YEAR || "",
};

/**
 * Catálogo de precios autorizados para suscripciones.
 * Los importes están en céntimos y la moneda en código ISO (EUR).
 * Se utilizan para validar que el importe cobrado por Stripe coincide
 * con el precio esperado del plan e intervalo contratados.
 *
 * Los seis precios de suscripción están aprobados y listos para producción.
 */
export const SUBSCRIPTION_PRICE_CATALOG: Record<PriceIdKey, PriceInfo> = {
  "pro-month": { amountCents: 32972, currency: "EUR" },
  "pro-quarter": { amountCents: 89024, currency: "EUR" },
  "pro-year": { amountCents: 395676, currency: "EUR" },
  "premium-month": { amountCents: 44997, currency: "EUR" },
  "premium-quarter": { amountCents: 121492, currency: "EUR" },
  "premium-year": { amountCents: 539964, currency: "EUR" },
};

/**
 * Obtiene los Price IDs de Stripe configurados en el entorno.
 * Lee las variables de entorno en cada llamada para permitir
 * pruebas con configuración controlada sin depender del momento
 * de carga del módulo.
 */
export function getStripePriceIds(): Record<PriceIdKey, string> {
  return {
    "pro-month": process.env.STRIPE_PRICE_PRO_MONTH || "",
    "pro-quarter": process.env.STRIPE_PRICE_PRO_QUARTER || "",
    "pro-year": process.env.STRIPE_PRICE_PRO_YEAR || "",
    "premium-month": process.env.STRIPE_PRICE_PREMIUM_MONTH || "",
    "premium-quarter": process.env.STRIPE_PRICE_PREMIUM_QUARTER || "",
    "premium-year": process.env.STRIPE_PRICE_PREMIUM_YEAR || "",
  };
}
