import Stripe from "stripe";
import { getStripeClient } from "../stripe/stripe.client";
import { STRIPE_PRICE_IDS } from "../stripe/stripe.plans";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

import {
  getWorkspaceBilling,
  updateStripeCustomerId,
} from "@/core/repositories/billing.repository";
import { PaymentMethodType } from "@/core/billing/payment-provider";

function generateIdempotencyKey(
  workspaceId: string,
  plan: string,
  interval: string,
): string {
  return `checkout_sub_${workspaceId}_${plan}_${interval}`;
}

export async function createBillingSession(
  workspaceId: string,
  userId: string,
  plan: "pro" | "premium",
  interval: "month" | "quarter" | "year" = "month",
  paymentMethodTypes: PaymentMethodType[] = ["card"],
  locale?: string,
) {

  const priceKey = `${plan}-${interval}`;

  const stripePriceId = STRIPE_PRICE_IDS[priceKey as keyof typeof STRIPE_PRICE_IDS];

  const appUrl = process.env.APP_URL;

  if (!stripePriceId) {
    throw new Error(
      `STRIPE_PRICE_${plan.toUpperCase()}_${interval.toUpperCase()}_NOT_CONFIGURED`,
    );
  }

  if (!appUrl) {
    throw new Error("APP_URL_NOT_CONFIGURED");
  }

  const stripe =
    getStripeClient();

  const billing =
    await getWorkspaceBilling(workspaceId, userId);

  let customerId: string | null = null;

  if (!customerId) {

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

    customerId =
      adminBilling?.stripe_customer_id ?? null;

    if (!customerId) {

      const customer =
        await stripe.customers.create({
          metadata: {
            workspaceId,
            userId,
          },
        });

      customerId =
        customer.id;

      await updateStripeCustomerId(
        workspaceId,
        customerId,
        userId,
      );
      }
    }

    const idempotencyKey = generateIdempotencyKey(workspaceId, plan, interval);

    const baseUrl = appUrl.replace(/\/+$/, "");
    const localeSegment = locale ? `/${locale}` : "";

    const session =
    await stripe.checkout.sessions.create({

      mode: "subscription",

      customer: customerId,

      line_items: [
        {
          price:
            stripePriceId,
          quantity: 1,
        },
      ],

      payment_method_types: paymentMethodTypes as Stripe.Checkout.SessionCreateParams.PaymentMethodType[],

      metadata: {
        workspaceId,
        plan,
        interval,
        userId,
      },

      client_reference_id: workspaceId,

      subscription_data: {
        metadata: {
          workspaceId,
          userId,
        },
      },

      success_url:
        `${baseUrl}${localeSegment}/billing/success`,

      cancel_url:
        `${baseUrl}${localeSegment}/billing/cancel`,

    }, {
      idempotencyKey,
    });


  return session.url;
}