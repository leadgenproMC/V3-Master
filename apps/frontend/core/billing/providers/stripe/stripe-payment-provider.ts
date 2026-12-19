/**
 * Proveedor de pago Stripe.
 *
 * Reutiliza el cliente Stripe existente (@/core/billing/stripe/stripe.client)
 * y los Price IDs (@/core/billing/stripe/stripe.plans).
 *
 * No recoge ni almacena datos de tarjeta: Stripe gestiona su propio Checkout.
 * La concesión de créditos y activación de suscripciones se delega a las
 * funciones RPC existentes (autoridad única en el repositorio de créditos/billing).
 */

import crypto from "crypto";
import Stripe from "stripe";

import {
  PaymentProvider,
  PaymentProviderName,
  PaymentPlan,
  PaymentInterval,
  PaymentMethodType,
  CreateCheckoutSessionInput,
  CreateCheckoutSessionResult,
  ParsedWebhookEvent,
} from "../../payment-provider";

import { STRIPE_PRICE_IDS } from "../../stripe/stripe.plans";
import { getStripeClient } from "../../stripe/stripe.client";
import { CREDIT_PACKS } from "../../services/credit-pack.catalog";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

/**
 * Obtiene el stripe_customer_id existente para el workspace o crea uno nuevo.
 * Nunca duplica customers de Stripe para el mismo workspace.
 */
async function getOrCreateStripeCustomer(
  stripe: Stripe,
  workspaceId: string,
  userId: string,
): Promise<string> {
  const admin = createSupabaseAdmin();

  const {
    data: adminBilling,
    error: adminBillingError,
  } = await admin
    .from("workspace_billing")
    .select("stripe_customer_id")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (adminBillingError) {
    throw adminBillingError;
  }

  let customerId: string | null = adminBilling?.stripe_customer_id ?? null;

  if (!customerId) {
    const customer = await stripe.customers.create({
      metadata: {
        workspaceId,
        userId,
      },
    });
    customerId = customer.id;

    const { error: updateError, data: updateData } = await admin
      .from("workspace_billing")
      .update({ stripe_customer_id: customerId })
      .eq("workspace_id", workspaceId)
      .select("workspace_id")
      .maybeSingle();

    if (updateError) {
      throw updateError;
    }

    if (!updateData) {
      throw new Error("WORKSPACE_BILLING_NOT_FOUND");
    }
  }

  return customerId;
}

export class StripePaymentProvider implements PaymentProvider {
  readonly name: PaymentProviderName = "stripe";

  isConfigured(): boolean {
    return Boolean(process.env.STRIPE_SECRET_KEY);
  }

  async createCheckoutSession(
    input: CreateCheckoutSessionInput
  ): Promise<CreateCheckoutSessionResult> {
    const stripe = getStripeClient();
    const appUrl = process.env.APP_URL;

    if (!appUrl) {
      throw new Error("APP_URL_NOT_CONFIGURED");
    }

    // Suscripciones únicamente con tarjeta mientras Bizum no esté soportado.
    const paymentMethodTypes: Stripe.Checkout.SessionCreateParams.PaymentMethodType[] =
      ["card"];

    const metadata: Record<string, string> = {
      workspaceId: input.workspaceId,
      userId: input.userId,
      ...(input.operationId ? { operationId: input.operationId } : {}),
    };

    if (input.creditPackId) {
      const pack = CREDIT_PACKS[input.creditPackId];

      if (!pack || !pack.available) {
        throw new Error("CREDIT_PACK_NOT_AVAILABLE");
      }

      metadata.creditPackId = input.creditPackId;

      const customerId = await getOrCreateStripeCustomer(
        stripe,
        input.workspaceId,
        input.userId,
      );

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer: customerId,
        payment_method_types: paymentMethodTypes,
        line_items: [
          {
            price_data: {
              currency: pack.currency.toLowerCase(),
              product_data: {
                name: pack.name,
                description: pack.description,
              },
              unit_amount: Math.round(pack.price * 100),
            },
            quantity: 1,
          },
        ],
        metadata,
        success_url: `${appUrl.replace(/\/+$/, "")}/${input.locale ? `/${input.locale}` : ""}/billing/success`,
        cancel_url: `${appUrl.replace(/\/+$/, "")}/${input.locale ? `/${input.locale}` : ""}/billing/cancel`,
      });

      return {
        checkoutUrl: session.url!,
        provider: "stripe",
        sessionId: session.id,
      };
    }

    const plan = input.plan;
    const interval = input.interval;

    if (!plan || !interval) {
      throw new Error("PLAN_OR_INTERVAL_REQUIRED");
    }

    const customerId = await getOrCreateStripeCustomer(
      stripe,
      input.workspaceId,
      input.userId,
    );

    const priceKey = `${plan}-${interval}` as keyof typeof STRIPE_PRICE_IDS;
    const stripePriceId = STRIPE_PRICE_IDS[priceKey];

    if (!stripePriceId) {
      throw new Error(
        `STRIPE_PRICE_${plan.toUpperCase()}_${interval.toUpperCase()}_NOT_CONFIGURED`
      );
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      payment_method_types: paymentMethodTypes,
      line_items: [
        {
          price: stripePriceId,
          quantity: 1,
        },
      ],
      metadata,
      subscription_data: {
        metadata: {
          workspaceId: input.workspaceId,
          userId: input.userId,
          plan: input.plan ?? "",
          interval: input.interval ?? "",
          ...(input.operationId ? { operationId: input.operationId } : {}),
        },
      },
      success_url: `${appUrl.replace(/\/+$/, "")}/${input.locale ? `/${input.locale}` : ""}/billing/success`,
      cancel_url: `${appUrl.replace(/\/+$/, "")}/${input.locale ? `/${input.locale}` : ""}/billing/cancel`,
    });

    return {
      checkoutUrl: session.url!,
      provider: "stripe",
      sessionId: session.id,
    };
  }

  async verifyWebhookSignature(
    body: string,
    signature: string | null
  ): Promise<boolean> {
    if (!signature || !STRIPE_WEBHOOK_SECRET) {
      return false;
    }

    try {
      const stripe = getStripeClient();
      stripe.webhooks.constructEvent(body, signature, STRIPE_WEBHOOK_SECRET);
      return true;
    } catch {
      return false;
    }
  }

  async parseWebhookEvent(
    body: string,
    signature: string | null
  ): Promise<ParsedWebhookEvent> {
    if (!signature || !STRIPE_WEBHOOK_SECRET) {
      throw new Error("INVALID_SIGNATURE");
    }

    const stripe = getStripeClient();
    const event = stripe.webhooks.constructEvent(
      body,
      signature,
      STRIPE_WEBHOOK_SECRET
    ) as Stripe.Event;

    const session = event.data.object as
      | Stripe.Checkout.Session
      | Stripe.Subscription
      | Stripe.Invoice
      | undefined;

    const metadata =
      session && "metadata" in session
        ? (session.metadata as Record<string, string>)
        : {};

    const workspaceId = metadata.workspaceId ?? "";
    const userId = metadata.userId ?? undefined;
    const creditPackId = metadata.creditPackId ?? undefined;

    return {
      eventId: event.id,
      eventType: event.type,
      workspaceId,
      userId,
      creditPackId,
      isSubscription: event.type.startsWith("invoice.") ||
        event.type.startsWith("customer.subscription") ||
        event.type.startsWith("checkout.session"),
      paymentConfirmed: false,
      raw: event,
    };
  }
}
