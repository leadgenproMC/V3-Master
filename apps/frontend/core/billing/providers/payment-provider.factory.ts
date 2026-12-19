/**
 * Fábrica de proveedores de pago.
 *
 * Selecciona el proveedor activo según la variable de entorno
 * ACTIVE_PAYMENT_PROVIDER.
 *
 * Valores válidos:
 *   - "stripe"   : Stripe como proveedor principal (estado actual).
 *   - "paycomet" : PAYCOMET como proveedor principal (cuando se contrate).
 *   - "none"     : Sin proveedor activo (modo pruebas / desactivado).
 *
 * Cuando se selecciona "paycomet", Stripe permanece disponible como
 * proveedor secundario preparado pero desactivado para checkout.
 */

export type {
  PaymentProvider,
  PaymentProviderName,
  PaymentPlan,
  PaymentInterval,
  PaymentMethodType,
  CreateCheckoutSessionInput,
  CreateCheckoutSessionResult,
  ParsedWebhookEvent,
} from "../payment-provider";

import { PaymentProvider, PaymentProviderName } from "../payment-provider";

import { StripePaymentProvider } from "./stripe/stripe-payment-provider";
import { PaycometPaymentProvider } from "./paycomet/paycomet-payment-provider";

const PROVIDER_REGISTRY: Record<PaymentProviderName, () => PaymentProvider> =
  {
    stripe: () => new StripePaymentProvider(),
    paycomet: () => new PaycometPaymentProvider(),
    none: () => {
      const { NonePaymentProvider } =
        require("./none/none-payment-provider");

      return new NonePaymentProvider();
    },
  };

let cachedProvider: PaymentProvider | null = null;

export function getActivePaymentProviderName(): PaymentProviderName {
  const raw = process.env.ACTIVE_PAYMENT_PROVIDER;

  if (
    raw === "stripe" ||
    raw === "paycomet" ||
    raw === "none"
  ) {
    return raw;
  }

  // Por defecto, Stripe si está configurado; si no, none.
  if (process.env.STRIPE_SECRET_KEY) {
    return "stripe";
  }

  return "none";
}

export function getActivePaymentProvider(): PaymentProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const name = getActivePaymentProviderName();
  const factory = PROVIDER_REGISTRY[name];

  if (!factory) {
    throw new Error(
      `PAYMENT_PROVIDER_NOT_SUPPORTED: ${name}`
    );
  }

  cachedProvider = factory();

  return cachedProvider;
}

export function isProviderConfigured(
  name: PaymentProviderName
): boolean {
  switch (name) {
    case "stripe":
      return Boolean(process.env.STRIPE_SECRET_KEY);
    case "paycomet":
      return Boolean(
        process.env.PAYCOMET_API_KEY &&
          process.env.PAYCOMET_MERCHANT_CODE &&
          process.env.PAYCOMET_TERMINAL_ID &&
          process.env.PAYCOMET_WEBHOOK_SECRET
      );
    case "none":
      return true;
    default:
      return false;
  }
}
