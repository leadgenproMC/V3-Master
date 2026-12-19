import crypto from "crypto";
import Stripe from "stripe";
import { getStripeClient } from "@/core/billing/stripe/stripe.client";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  claimStripeWebhookEvent,
  completeStripeWebhookEvent,
  failStripeWebhookEvent,
  updateStripeWorkspaceBillingAdmin,
} from "@/core/repositories/billing.repository";
import { syncWorkspaceBilling } from "@/core/billing/services/billing-sync.service";
import { refreshWorkspacePermissions } from "@/core/rbac/services/rbac-sync.service";
import {
  validateSubscriptionAmount,
  isEventStale,
  shouldSkipStatusUpdate,
  safeGetCustomerId,
  safeGetSubscriptionId,
} from "@/app/api/billing/stripe/webhook-pure";
import {
  isCheckoutSession,
  isInvoiceObject,
  isSubscriptionActive,
  isPaymentConfirmed,
  verifyWorkspaceAssociation,
} from "@/app/api/billing/stripe/webhook-processing.service";
const SUPPORTED_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "invoice.payment_succeeded",
  "invoice.payment_failed",
]);
type SubscriptionBillingRecord = {
  workspace_id: string;
  plan: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
  status: string | null;
};
function getCustomerId(subscription: Stripe.Subscription): string | null {
  return typeof subscription.customer === "string"
    ? subscription.customer
    : subscription.customer?.id ?? null;
}
export async function POST(req: Request) {
  const body = await req.text();
  const stripe = getStripeClient();
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing signature", { status: 400 });
  }
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return new Response("Webhook not configured", { status: 503 });
  }
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return new Response("Webhook Error", { status: 400 });
  }
  // Este endpoint legacy procesa eventos de suscripción y checkout.
  // Los eventos desconocidos se aceptan con 200 para evitar reintentos
  // innecesarios de Stripe.
  if (!SUPPORTED_EVENTS.has(event.type)) {
    return new Response(
      JSON.stringify({ received: true, ignored: true, type: event.type }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  // ─── checkout.session.completed / async_payment_succeeded ───
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    if (!isCheckoutSession(session)) {
      return new Response("Invalid checkout session object", { status: 400 });
    }

    const workspaceId =
      session.metadata?.workspaceId ?? session.client_reference_id ?? undefined;
    const userId = session.metadata?.userId ?? undefined;

    if (!workspaceId || !userId) {
      return new Response(
        JSON.stringify({ error: "MISSING_WORKSPACE_OR_USER_ID" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const amountCents = session.amount_total ?? undefined;
    const currency = session.currency ?? undefined;

    const stripePriceId =
      session.line_items?.data[0]?.price?.id ?? undefined;

    const eventCreated = session.created;

    let attemptCount = 0;

    try {
      const claim = await claimStripeWebhookEvent(
        event.id,
        event.type,
        workspaceId,
        event as unknown as Record<string, unknown>,
        signature,
        crypto.createHash("sha256").update(body).digest("hex"),
        true,
      );

      if (!claim.claimed) {
        return new Response(
          JSON.stringify({
            ok: true,
            duplicate: true,
            status: claim.status,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      attemptCount = claim.attempt_count;

      const customerId = safeGetCustomerId(session);
      const subscriptionId = safeGetSubscriptionId(session);

      const association = await verifyWorkspaceAssociation({
        workspaceId,
        customerId,
        subscriptionId,
      });

      if (!association.associationVerified) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            "WORKSPACE_ASSOCIATION_NOT_VERIFIED",
          );
          if (!failResult) {
            return new Response(
              JSON.stringify({ error: "FAIL_RPC_RETURNED_FALSE" }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }
        } catch (failError) {
          return new Response(
            JSON.stringify({
              error: `FAIL_RPC_ERROR: ${
                failError instanceof Error
                  ? failError.message
                  : String(failError)
              }`,
            }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({ error: "WORKSPACE_ASSOCIATION_NOT_VERIFIED" }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        );
      }

      const paymentConfirmed = isPaymentConfirmed(session);
      const subscription = session.subscription;

      if (
        event.type === "checkout.session.async_payment_succeeded" ||
        event.type === "checkout.session.completed"
      ) {
        if (!paymentConfirmed || !isSubscriptionActive(subscription)) {
          let completed;
          try {
            completed = await completeStripeWebhookEvent(
              event.id,
              attemptCount,
            );
          } catch (completeError) {
            return new Response(
              JSON.stringify({
                error: `COMPLETE_RPC_ERROR: ${
                  completeError instanceof Error
                    ? completeError.message
                    : String(completeError)
                }`,
              }),
              {
                status: 500,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
          if (!completed) {
            return new Response(
              JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
              {
                status: 500,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
          return new Response(
            JSON.stringify({ ok: true, skipped: true }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        }

        if (shouldSkipStatusUpdate(association.currentStatus, "active")) {
          let completed;
          try {
            completed = await completeStripeWebhookEvent(
              event.id,
              attemptCount,
            );
          } catch (completeError) {
            return new Response(
              JSON.stringify({
                error: `COMPLETE_RPC_ERROR: ${
                  completeError instanceof Error
                    ? completeError.message
                    : String(completeError)
                }`,
              }),
              {
                status: 500,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
          if (!completed) {
            return new Response(
              JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
              {
                status: 500,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
          return new Response(
            JSON.stringify({ ok: true, skipped: true }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        }

        if (isEventStale(eventCreated, association.updatedAt)) {
          let completed;
          try {
            completed = await completeStripeWebhookEvent(
              event.id,
              attemptCount,
            );
          } catch (completeError) {
            return new Response(
              JSON.stringify({
                error: `COMPLETE_RPC_ERROR: ${
                  completeError instanceof Error
                    ? completeError.message
                    : String(completeError)
                }`,
              }),
              {
                status: 500,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
          if (!completed) {
            return new Response(
              JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
              {
                status: 500,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
          return new Response(
            JSON.stringify({ ok: true, skipped: true }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        }

        const priceValidation = validateSubscriptionAmount(
          stripePriceId,
          amountCents,
          currency,
        );
        if (!priceValidation.valid) {
          try {
            const failResult = await failStripeWebhookEvent(
              event.id,
              attemptCount,
              priceValidation.error ?? "SUBSCRIPTION_VALIDATION_FAILED",
            );
            if (!failResult) {
              return new Response(
                JSON.stringify({ error: "FAIL_RPC_RETURNED_FALSE" }),
                { status: 500, headers: { "Content-Type": "application/json" } },
              );
            }
          } catch (failError) {
            return new Response(
              JSON.stringify({
                error: `FAIL_RPC_ERROR: ${
                  failError instanceof Error
                    ? failError.message
                    : String(failError)
                }`,
              }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({
              error: priceValidation.error ?? "SUBSCRIPTION_VALIDATION_FAILED",
            }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        }

        const planValue =
          (session.metadata as { plan?: string } | undefined)?.plan;

        if (!planValue || (planValue !== "pro" && planValue !== "premium")) {
          try {
            const failResult = await failStripeWebhookEvent(
              event.id,
              attemptCount,
              "MISSING_OR_INVALID_PLAN",
            );
            if (!failResult) {
              return new Response(
                JSON.stringify({ error: "FAIL_RPC_RETURNED_FALSE" }),
                { status: 500, headers: { "Content-Type": "application/json" } },
              );
            }
          } catch (failError) {
            return new Response(
              JSON.stringify({
                error: `FAIL_RPC_ERROR: ${
                  failError instanceof Error
                    ? failError.message
                    : String(failError)
                }`,
              }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({ error: "MISSING_OR_INVALID_PLAN" }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        }

        await updateStripeWorkspaceBillingAdmin(workspaceId, {
          plan: planValue,
          subscriptionStatus: "active",
          stripeSubscriptionId: typeof subscription === "object" ? subscription.id : subscription,
        });

        await syncWorkspaceBilling(workspaceId, userId ?? "webhook");
        await refreshWorkspacePermissions(workspaceId);

        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return new Response(
            JSON.stringify({
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error
                  ? completeError.message
                  : String(completeError)
              }`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (!completed) {
          return new Response(
            JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        return new Response(
          JSON.stringify({ ok: true }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          await failStripeWebhookEvent(event.id, attemptCount, message);
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return new Response(
        JSON.stringify({ error: "PROCESSING_FAILED" }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  // ─── checkout.session.async_payment_failed ───
  if (event.type === "checkout.session.async_payment_failed") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (!isCheckoutSession(session)) {
      return new Response("Invalid checkout session object", { status: 400 });
    }

    const workspaceId =
      session.metadata?.workspaceId ?? session.client_reference_id ?? undefined;
    const userId = session.metadata?.userId ?? undefined;

    if (!workspaceId || !userId) {
      return new Response(
        JSON.stringify({ error: "MISSING_WORKSPACE_OR_USER_ID" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    let attemptCount = 0;

    try {
      const claim = await claimStripeWebhookEvent(
        event.id,
        event.type,
        workspaceId,
        event as unknown as Record<string, unknown>,
        signature,
        crypto.createHash("sha256").update(body).digest("hex"),
        true,
      );

      if (!claim.claimed) {
        return new Response(
          JSON.stringify({
            ok: true,
            duplicate: true,
            status: claim.status,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      attemptCount = claim.attempt_count;

      const customerId = safeGetCustomerId(session);
      const subscriptionId = safeGetSubscriptionId(session);

      const association = await verifyWorkspaceAssociation({
        workspaceId,
        customerId,
        subscriptionId,
      });

      if (!association.associationVerified) {
        try {
          await failStripeWebhookEvent(
            event.id,
            attemptCount,
            "WORKSPACE_ASSOCIATION_NOT_VERIFIED",
          );
        } catch {
          // Se conserva el error original de procesamiento.
        }
        return new Response(
          JSON.stringify({ error: "WORKSPACE_ASSOCIATION_NOT_VERIFIED" }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        );
      }

      await updateStripeWorkspaceBillingAdmin(workspaceId, {
        subscriptionStatus: "payment_failed",
      });
      await syncWorkspaceBilling(workspaceId, userId ?? "webhook");
      await refreshWorkspacePermissions(workspaceId);

      let completed;
      try {
        completed = await completeStripeWebhookEvent(event.id, attemptCount);
      } catch (completeError) {
        return new Response(
          JSON.stringify({
            error: `COMPLETE_RPC_ERROR: ${
              completeError instanceof Error
                ? completeError.message
                : String(completeError)
            }`,
          }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (!completed) {
        return new Response(
          JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return new Response(
        JSON.stringify({ ok: true, failed: true }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          await failStripeWebhookEvent(event.id, attemptCount, message);
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return new Response(
        JSON.stringify({ error: "PROCESSING_FAILED" }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  }

  // ─── invoice.payment_succeeded ───
  if (event.type === "invoice.payment_succeeded") {
    const invoice = event.data.object as Stripe.Invoice;
    if (!isInvoiceObject(invoice)) {
      return new Response("Invalid invoice object", { status: 400 });
    }

    const subscriptionId = (invoice as {
      subscription?: string | null;
    }).subscription;
    const customerId = invoice.customer as string | undefined;

    if (!subscriptionId || !customerId) {
      return new Response(
        JSON.stringify({ error: "MISSING_SUBSCRIPTION_OR_CUSTOMER" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const db = createSupabaseAdmin();
    const { data: billingByCustomer, error: billingByCustomerError } =
      await db
        .from("workspace_billing")
        .select(
          "workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at",
        )
        .eq("stripe_customer_id", customerId)
        .maybeSingle();

    if (billingByCustomerError || !billingByCustomer) {
      return new Response(
        JSON.stringify({ error: "WORKSPACE_BILLING_NOT_FOUND" }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      );
    }

    const workspaceId = billingByCustomer.workspace_id;
    const userId =
      (invoice.metadata as Record<string, string> | undefined)?.userId ??
      undefined;

    let attemptCount = 0;

    try {
      const claim = await claimStripeWebhookEvent(
        event.id,
        event.type,
        workspaceId,
        event as unknown as Record<string, unknown>,
        signature,
        crypto.createHash("sha256").update(body).digest("hex"),
        true,
      );

      if (!claim.claimed) {
        return new Response(
          JSON.stringify({
            ok: true,
            duplicate: true,
            status: claim.status,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      attemptCount = claim.attempt_count;

      const association = await verifyWorkspaceAssociation({
        workspaceId,
        customerId,
        subscriptionId,
      });

      if (shouldSkipStatusUpdate(association.currentStatus, "active")) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(
            event.id,
            attemptCount,
          );
        } catch (completeError) {
          return new Response(
            JSON.stringify({
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error
                  ? completeError.message
                  : String(completeError)
              }`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (!completed) {
          return new Response(
            JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        return new Response(
          JSON.stringify({ ok: true, skipped: true }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      if (isEventStale(invoice.created, association.updatedAt)) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(
            event.id,
            attemptCount,
          );
        } catch (completeError) {
          return new Response(
            JSON.stringify({
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error
                  ? completeError.message
                  : String(completeError)
              }`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (!completed) {
          return new Response(
            JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        return new Response(
          JSON.stringify({ ok: true, skipped: true }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      await syncWorkspaceBilling(workspaceId, userId ?? "webhook");
      await updateStripeWorkspaceBillingAdmin(workspaceId, {
        subscriptionStatus: "active",
        stripeSubscriptionId: subscriptionId,
      });
      await refreshWorkspacePermissions(workspaceId);

      let completed;
      try {
        completed = await completeStripeWebhookEvent(event.id, attemptCount);
      } catch (completeError) {
        return new Response(
          JSON.stringify({
            error: `COMPLETE_RPC_ERROR: ${
              completeError instanceof Error
                ? completeError.message
                : String(completeError)
            }`,
          }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (!completed) {
        return new Response(
          JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return new Response(
        JSON.stringify({ ok: true }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          await failStripeWebhookEvent(event.id, attemptCount, message);
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return new Response(
        JSON.stringify({ error: "PROCESSING_FAILED" }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  }

  // ─── invoice.payment_failed ───
  if (event.type === "invoice.payment_failed") {
    const invoice = event.data.object as Stripe.Invoice;
    if (!isInvoiceObject(invoice)) {
      return new Response("Invalid invoice object", { status: 400 });
    }

    const subscriptionId = (invoice as {
      subscription?: string | null;
    }).subscription;
    const customerId = invoice.customer as string | undefined;

    if (!subscriptionId) {
      return new Response(
        JSON.stringify({ error: "MISSING_SUBSCRIPTION" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const db = createSupabaseAdmin();
    const { data: billingByCustomer, error: billingByCustomerError } =
      await db
        .from("workspace_billing")
        .select(
          "workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at",
        )
        .eq("stripe_customer_id", customerId ?? "")
        .maybeSingle();

    if (billingByCustomerError || !billingByCustomer) {
      return new Response(
        JSON.stringify({ error: "WORKSPACE_BILLING_NOT_FOUND" }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      );
    }

    const workspaceId = billingByCustomer.workspace_id;

    let attemptCount = 0;

    try {
      const claim = await claimStripeWebhookEvent(
        event.id,
        event.type,
        workspaceId,
        event as unknown as Record<string, unknown>,
        signature,
        crypto.createHash("sha256").update(body).digest("hex"),
        true,
      );

      if (!claim.claimed) {
        return new Response(
          JSON.stringify({
            ok: true,
            duplicate: true,
            status: claim.status,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      attemptCount = claim.attempt_count;

      const association = await verifyWorkspaceAssociation({
        workspaceId,
        customerId,
        subscriptionId,
      });

      if (shouldSkipStatusUpdate(association.currentStatus, "past_due")) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(
            event.id,
            attemptCount,
          );
        } catch (completeError) {
          return new Response(
            JSON.stringify({
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error
                  ? completeError.message
                  : String(completeError)
              }`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (!completed) {
          return new Response(
            JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        return new Response(
          JSON.stringify({ ok: true, skipped: true }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      if (isEventStale(invoice.created, association.updatedAt)) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(
            event.id,
            attemptCount,
          );
        } catch (completeError) {
          return new Response(
            JSON.stringify({
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error
                  ? completeError.message
                  : String(completeError)
              }`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (!completed) {
          return new Response(
            JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        return new Response(
          JSON.stringify({ ok: true, skipped: true }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      await updateStripeWorkspaceBillingAdmin(workspaceId, {
        subscriptionStatus: "past_due",
        stripeSubscriptionId: subscriptionId,
      });
      await refreshWorkspacePermissions(workspaceId);

      let completed;
      try {
        completed = await completeStripeWebhookEvent(event.id, attemptCount);
      } catch (completeError) {
        return new Response(
          JSON.stringify({
            error: `COMPLETE_RPC_ERROR: ${
              completeError instanceof Error
                ? completeError.message
                : String(completeError)
            }`,
          }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (!completed) {
        return new Response(
          JSON.stringify({ error: "COMPLETE_RPC_RETURNED_FALSE" }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return new Response(
        JSON.stringify({ ok: true }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          await failStripeWebhookEvent(event.id, attemptCount, message);
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return new Response(
        JSON.stringify({ error: "PROCESSING_FAILED" }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  }

  // ─── customer.subscription.created / updated / deleted ───
  const subscription = event.data.object as Stripe.Subscription;
  const customerId = getCustomerId(subscription);
  if (!customerId || !subscription.id) {
    return new Response("Invalid subscription association", { status: 400 });
  }

  let workspaceId: string | null = null;
  let attemptCount = 0;
  let claimAcquired = false;

  try {
    const db = createSupabaseAdmin();
    const { data: billing, error: lookupError } = await db
      .from("workspace_billing")
      .select(
        "workspace_id, plan, stripe_customer_id, stripe_subscription_id, subscription_status, current_period_end, status",
      )
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
    if (lookupError) {
      throw lookupError;
    }
    if (!billing?.workspace_id) {
      throw new Error("WORKSPACE_BILLING_NOT_FOUND");
    }
    const resolvedWorkspaceId = billing.workspace_id;
    if (typeof resolvedWorkspaceId !== "string" || !resolvedWorkspaceId) {
      throw new Error("INVALID_WORKSPACE_ID");
    }
    workspaceId = resolvedWorkspaceId;
    const record = billing as SubscriptionBillingRecord;

    const isCreated = event.type === "customer.subscription.created";
    const isDeleted = event.type === "customer.subscription.deleted";

    if (isCreated) {
      const previousStatus = record.subscription_status;
      const previousSubscriptionIsTerminal =
        previousStatus === "canceled" ||
        previousStatus === "past_due" ||
        previousStatus === "payment_failed";
      if (
        record.stripe_subscription_id &&
        record.stripe_subscription_id !== subscription.id &&
        !previousSubscriptionIsTerminal
      ) {
        throw new Error("SUBSCRIPTION_ASSOCIATION_CONFLICT");
      }
    } else if (!isDeleted && record.stripe_subscription_id !== subscription.id) {
      throw new Error("SUBSCRIPTION_ID_MISMATCH");
    }

    const claim = await claimStripeWebhookEvent(
      event.id,
      event.type,
      resolvedWorkspaceId,
      event.data.object as unknown as Record<string, unknown>,
      signature,
      "",
      true,
    );
    attemptCount = claim.attempt_count;
    if (!claim.claimed) {
      return new Response(
        JSON.stringify({ duplicate: true, status: claim.status }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }
    claimAcquired = true;

    const subscriptionStatus = isDeleted ? "canceled" : subscription.status;
    const update: Record<string, unknown> = {
      subscription_status: subscriptionStatus,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscription.id,
    };
    if (!isDeleted) {
      const periodEnd = subscription.items.data[0]?.current_period_end;
      update.current_period_end = periodEnd
        ? new Date(periodEnd * 1000).toISOString()
        : null;
    }

    if (
      !isDeleted &&
      (subscriptionStatus === "active" || subscriptionStatus === "trialing")
    ) {
      const priceItem = subscription.items.data[0]?.price;
      const priceId = priceItem?.id ?? undefined;
      const priceAmountCents = priceItem?.unit_amount ?? undefined;
      const priceCurrency = priceItem?.currency ?? undefined;

      const priceValidation = validateSubscriptionAmount(
        priceId,
        priceAmountCents,
        priceCurrency,
      );
      if (!priceValidation.valid) {
        // No se establece plan: el priceId no está autorizado o el importe
        // no coincide con el catálogo. Se conserva el plan actual.
      } else if (priceValidation.priceIdKey) {
        update.plan = priceValidation.priceIdKey;
      }
    }

    if (isDeleted && subscriptionStatus === "canceled") {
      update.plan = record.plan;
      update.subscription_status = "canceled";
    }

    let updateQuery = db
      .from("workspace_billing")
      .update(update)
      .eq("workspace_id", workspaceId)
      .eq("stripe_customer_id", customerId);
    if (record.stripe_subscription_id) {
      updateQuery = updateQuery.eq(
        "stripe_subscription_id",
        record.stripe_subscription_id,
      );
    } else {
      updateQuery = updateQuery.is("stripe_subscription_id", null);
    }
    const { data: updatedBilling, error: updateError } = await updateQuery
      .select("workspace_id, plan, stripe_subscription_id")
      .maybeSingle();
    if (updateError) {
      throw updateError;
    }
    if (!updatedBilling) {
      throw new Error("WORKSPACE_BILLING_UPDATE_CONFLICT");
    }

    if (
      !isDeleted &&
      Object.prototype.hasOwnProperty.call(update, "plan")
    ) {
      await syncWorkspaceBilling(resolvedWorkspaceId, resolvedWorkspaceId);
    }
    await refreshWorkspacePermissions(resolvedWorkspaceId);

    const completed = await completeStripeWebhookEvent(
      event.id,
      attemptCount,
    );
    if (!completed) {
      throw new Error("STRIPE_WEBHOOK_COMPLETE_FAILED");
    }
    return new Response("ok", { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    if (claimAcquired && workspaceId) {
      try {
        await failStripeWebhookEvent(event.id, attemptCount, message);
      } catch {
        // Se conserva el error original de procesamiento.
      }
    }
    console.error("[legacy-stripe-webhook] Processing failed", {
      eventId: event.id,
      eventType: event.type,
      workspaceId,
      error: message,
    });
    return new Response("Processing failed", { status: 500 });
  }
}
