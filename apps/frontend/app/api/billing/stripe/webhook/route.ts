import crypto from "crypto";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripeClient } from "@/core/billing/stripe/stripe.client";
import { syncWorkspaceBilling } from "@/core/billing/services/billing-sync.service";
import { refreshWorkspacePermissions } from "@/core/rbac/services/rbac-sync.service";
import {
  claimStripeWebhookEvent,
  completeStripeWebhookEvent,
  failStripeWebhookEvent,
  updateStripeWorkspaceBillingAdmin,
  createStripeCreditPurchasePending,
  completeStripeCreditPurchase,
} from "@/core/repositories/billing.repository";
import {
  grantWorkspaceCreditsAdmin,
  getWorkspaceCreditsAdmin,
} from "@/core/repositories/credits.repository";
import {
  creditsToGrantIsValid,
  validateCreditPack,
} from "@/core/billing/services/credit-pack-validation";
import {
  shouldSkipStatusUpdate,
  validateSubscriptionAmount,
  isEventStale,
  validateInvoiceLineItems,
  safeGetCustomerId,
  safeGetPaymentIntentCustomerId,
  safeGetSubscriptionId,
  safeGetPaymentIntentId,
} from "@/app/api/billing/stripe/webhook-pure";
import {
  isCheckoutSession,
  isSubscriptionObject,
  isInvoiceObject,
  isSubscriptionActive,
  isPaymentConfirmed,
  isCreditPackSession,
  verifyWorkspaceAssociation,
} from "@/app/api/billing/stripe/webhook-processing.service";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Determina si un objeto es un PaymentIntent de Stripe.
 */
function isPaymentIntentObject(
  value: unknown
): value is Stripe.PaymentIntent {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    "status" in value &&
    "amount" in value &&
    "currency" in value
  );
}

/**
 * Helper interno: procesar compra de pack de créditos tras validación.
 * Usado tanto por payment_intent.succeeded como por checkout.session.completed.
 */
async function processCreditPackPurchase({
  eventId,
  attemptCount,
  workspaceId,
  userId,
  paymentIntent,
  creditPackId,
  amountCents,
  currency,
}: {
  eventId: string;
  attemptCount: number;
  workspaceId: string;
  userId: string;
  paymentIntent: Stripe.PaymentIntent;
  creditPackId: string;
  amountCents: number | undefined;
  currency: string | undefined;
}): Promise<NextResponse> {
  const validation = validateCreditPack(creditPackId, amountCents, currency);
  if (!validation.valid) {
    try {
      const failResult = await failStripeWebhookEvent(
        eventId,
        attemptCount,
        validation.error ?? "VALIDATION_FAILED"
      );
      if (!failResult) {
        return NextResponse.json(
          { error: "FAIL_RPC_RETURNED_FALSE" },
          { status: 500 },
        );
      }
    } catch (failError) {
      return NextResponse.json(
        {
          error: `FAIL_RPC_ERROR: ${
            failError instanceof Error ? failError.message : String(failError)
          }`,
        },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error: validation.error },
      { status: 400 }
    );
  }

  // Validar membresía antes de conceder créditos
  const memberCheck = await getWorkspaceCreditsAdmin(workspaceId, userId);
  if (!memberCheck) {
    try {
      const failResult = await failStripeWebhookEvent(
        eventId,
        attemptCount,
        "WORKSPACE_ACCESS_DENIED"
      );
      if (!failResult) {
        return NextResponse.json(
          { error: "FAIL_RPC_RETURNED_FALSE" },
          { status: 500 },
        );
      }
    } catch (failError) {
      return NextResponse.json(
        {
          error: `FAIL_RPC_ERROR: ${
            failError instanceof Error ? failError.message : String(failError)
          }`,
        },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error: "WORKSPACE_ACCESS_DENIED" },
      { status: 403 }
    );
  }

  // Crear compra pendiente con proveedorPaymentId estable (PaymentIntent ID)
  const purchaseResult = await createStripeCreditPurchasePending({
    userId,
    workspaceId,
    providerPaymentId: paymentIntent.id,
    amountCents: amountCents ?? 0,
    currency: currency ?? "EUR",
    metadata: {
      creditPackId,
      eventId,
      ...(paymentIntent.metadata?.operationId
        ? { operationId: paymentIntent.metadata.operationId }
        : {}),
    },
  });

  // Si ya está completada, no volver a conceder créditos (idempotencia)
  if (purchaseResult.status === "completed") {
    let completed;
    try {
      completed = await completeStripeWebhookEvent(eventId, attemptCount);
    } catch (completeError) {
      return NextResponse.json(
        {
          error: `COMPLETE_RPC_ERROR: ${
            completeError instanceof Error ? completeError.message : String(completeError)
          }`,
        },
        { status: 500 },
      );
    }
    if (!completed) {
      return NextResponse.json(
        { error: "COMPLETE_RPC_RETURNED_FALSE" },
        { status: 500 },
      );
    }
    return NextResponse.json({
      ok: true,
      creditsGranted: 0,
      alreadyCompleted: true,
    });
  }

  // Conceder créditos mediante RPC con clave idempotente estable
  const grantResult = await grantWorkspaceCreditsAdmin(
    workspaceId,
    userId,
    validation.credits,
    "purchase_grant",
    purchaseResult.idempotencyKey,
    "purchased",
  );

  // Completar la compra solo después de confirmar la concesión
  await completeStripeCreditPurchase(purchaseResult.idempotencyKey);

  let completed;
  try {
    completed = await completeStripeWebhookEvent(eventId, attemptCount);
  } catch (completeError) {
    return NextResponse.json(
      {
        error: `COMPLETE_RPC_ERROR: ${
          completeError instanceof Error ? completeError.message : String(completeError)
        }`,
      },
      { status: 500 },
    );
  }
  if (!completed) {
    return NextResponse.json(
      { error: "COMPLETE_RPC_RETURNED_FALSE" },
      { status: 500 },
    );
  }
  return NextResponse.json({
    ok: true,
    creditsGranted: grantResult,
    purchaseId: purchaseResult.purchaseId,
  });
}

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "MISSING_SIGNATURE" }, { status: 400 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "WEBHOOK_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const stripe = getStripeClient();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "INVALID_SIGNATURE" }, { status: 400 });
  }

  const eventType = event.type;
  const eventObject = event.data.object;

  // === CLASIFICACIÓN POR TIPO DE EVENTO ===
  // Clasificar primero por event.type, luego interpretar el objeto
  // con el tipo Stripe correspondiente.

  // === payment_intent.succeeded ===
  if (eventType === "payment_intent.succeeded") {
    const paymentIntent = eventObject as Stripe.PaymentIntent;
    if (!isPaymentIntentObject(paymentIntent)) {
      return NextResponse.json({ error: "INVALID_EVENT_OBJECT" }, { status: 400 });
    }

    const workspaceId =
      paymentIntent.metadata?.workspaceId ?? undefined;
    const userId = paymentIntent.metadata?.userId ?? undefined;
    const creditPackId = paymentIntent.metadata?.creditPackId ?? undefined;
    const amountCents = paymentIntent.amount ?? undefined;
    const currency = paymentIntent.currency ?? undefined;

    if (!workspaceId || !userId) {
      return NextResponse.json({ error: "MISSING_WORKSPACE_OR_USER_ID" }, { status: 400 });
    }

    const customerId = safeGetPaymentIntentCustomerId(paymentIntent);

    // Resolver workspace por customer_id de Stripe
    const db = createSupabaseAdmin();
    const {
      data: billingByCustomer,
      error: billingByCustomerError,
    } = await db
      .from("workspace_billing")
      .select("workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at")
      .eq("stripe_customer_id", customerId ?? "")
      .maybeSingle();

    if (billingByCustomerError || !billingByCustomer) {
      return NextResponse.json(
        { error: "WORKSPACE_BILLING_NOT_FOUND" },
        { status: 404 },
      );
    }

    const resolvedWorkspaceId = billingByCustomer.workspace_id;
    if (resolvedWorkspaceId !== workspaceId) {
      return NextResponse.json(
        { error: "WORKSPACE_ID_MISMATCH" },
        { status: 403 }
      );
    }

    // Reclamar el evento ANTES de procesar
    let claim;
    try {
      claim = await claimStripeWebhookEvent(
        event.id,
        event.type,
        workspaceId,
        event as unknown as Record<string, unknown>,
        signature,
        crypto.createHash('sha256').update(body).digest('hex'),
        true
      );
    } catch (claimError) {
      return NextResponse.json(
        { error: claimError instanceof Error ? claimError.message : String(claimError) },
        { status: 409 }
      );
    }

    if (!claim.claimed) {
      return NextResponse.json({ ok: true, duplicate: true, status: claim.status });
    }

    const association = await verifyWorkspaceAssociation({
      workspaceId,
      customerId,
      subscriptionId: undefined,
    });

    if (!association.associationVerified) {
      try {
        const failResult = await failStripeWebhookEvent(
          event.id,
          claim.attempt_count,
          "Workspace association not verified"
        );
        if (!failResult) {
          return NextResponse.json(
            { error: "FAIL_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
      } catch (failError) {
        return NextResponse.json(
          {
            error: `FAIL_RPC_ERROR: ${
              failError instanceof Error ? failError.message : String(failError)
            }`,
          },
          { status: 500 },
        );
      }
      return NextResponse.json(
        { error: "WORKSPACE_ASSOCIATION_NOT_VERIFIED" },
        { status: 403 },
      );
    }

    // Validar importe y moneda reales de Stripe (no metadata)
    if (creditPackId) {
      return processCreditPackPurchase({
        eventId: event.id,
        attemptCount: claim.attempt_count,
        workspaceId,
        userId,
        paymentIntent,
        creditPackId,
        amountCents,
        currency,
      });
    }

    // Para PaymentIntents no relacionados con packs (ej. suscripciones con SCA),
    // el estado de suscripción se gestiona mediante checkout.session.completed
    let completeResult;
    try {
      completeResult = await completeStripeWebhookEvent(
        event.id,
        claim.attempt_count
      );
    } catch (completeError) {
      return NextResponse.json(
        {
          error: `COMPLETE_RPC_ERROR: ${
            completeError instanceof Error ? completeError.message : String(completeError)
          }`,
        },
        { status: 500 },
      );
    }
    if (!completeResult) {
      return NextResponse.json(
        { error: "COMPLETE_RPC_RETURNED_FALSE" },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true, skipped: true });
  }

  // === payment_intent.payment_failed ===
  if (eventType === "payment_intent.payment_failed") {
    const paymentIntent = eventObject as Stripe.PaymentIntent;
    if (!isPaymentIntentObject(paymentIntent)) {
      return NextResponse.json({ error: "INVALID_EVENT_OBJECT" }, { status: 400 });
    }

    const workspaceId =
      paymentIntent.metadata?.workspaceId ?? undefined;
    const userId = paymentIntent.metadata?.userId ?? undefined;

    if (!workspaceId || !userId) {
      return NextResponse.json({ error: "MISSING_WORKSPACE_OR_USER_ID" }, { status: 400 });
    }

    const customerId = safeGetPaymentIntentCustomerId(paymentIntent);

    // Resolver workspace por customer_id
    const db = createSupabaseAdmin();
    const {
      data: billingByCustomer,
      error: billingByCustomerError,
    } = await db
      .from("workspace_billing")
      .select("workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at")
      .eq("stripe_customer_id", customerId ?? "")
      .maybeSingle();

    if (billingByCustomerError || !billingByCustomer) {
      return NextResponse.json(
        { error: "WORKSPACE_BILLING_NOT_FOUND" },
        { status: 404 },
      );
    }

    const resolvedWorkspaceId = billingByCustomer.workspace_id;
    if (resolvedWorkspaceId !== workspaceId) {
      return NextResponse.json(
        { error: "WORKSPACE_ID_MISMATCH" },
        { status: 403 }
      );
    }

    // Reclamar el evento
    let claim;
    try {
      claim = await claimStripeWebhookEvent(
        event.id,
        event.type,
        workspaceId,
        event as unknown as Record<string, unknown>,
        signature,
        crypto.createHash('sha256').update(body).digest('hex'),
        true
      );
    } catch (claimError) {
      return NextResponse.json(
        { error: claimError instanceof Error ? claimError.message : String(claimError) },
        { status: 409 }
      );
    }

    if (!claim.claimed) {
      return NextResponse.json({ ok: true, duplicate: true, status: claim.status });
    }

    const association = await verifyWorkspaceAssociation({
      workspaceId,
      customerId,
      subscriptionId: undefined,
    });

    if (!association.associationVerified) {
      try {
        const failResult = await failStripeWebhookEvent(
          event.id,
          claim.attempt_count,
          "Workspace association not verified"
        );
        if (!failResult) {
          return NextResponse.json(
            { error: "FAIL_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
      } catch (failError) {
        return NextResponse.json(
          {
            error: `FAIL_RPC_ERROR: ${
              failError instanceof Error ? failError.message : String(failError)
            }`,
          },
          { status: 500 },
        );
      }
      return NextResponse.json(
        { error: "WORKSPACE_ASSOCIATION_NOT_VERIFIED" },
        { status: 403 },
      );
    }

    // Registrar intento de pago fallido (solo para trazabilidad, no bloquear).
    // Un pack es un pago único: no toca subscription_status.
    let completeResult;
    try {
      completeResult = await completeStripeWebhookEvent(
        event.id,
        claim.attempt_count
      );
    } catch (completeError) {
      return NextResponse.json(
        {
          error: `COMPLETE_RPC_ERROR: ${
            completeError instanceof Error ? completeError.message : String(completeError)
          }`,
        },
        { status: 500 },
      );
    }
    if (!completeResult) {
      return NextResponse.json(
        { error: "COMPLETE_RPC_RETURNED_FALSE" },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true, failed: true });
  }

  // === payment_intent.processing ===
  if (eventType === "payment_intent.processing") {
    // Estado intermedio: no hay acción requerida.
    // El pago se confirmará con payment_intent.succeeded
    // o fallará con payment_intent.payment_failed.
    return NextResponse.json({ ok: true, skipped: true });
  }

  // === checkout.session.completed, async_payment_succeeded, async_payment_failed ===
  if (
    eventType === "checkout.session.completed" ||
    eventType === "checkout.session.async_payment_succeeded" ||
    eventType === "checkout.session.async_payment_failed"
  ) {
    const session = eventObject as Stripe.Checkout.Session;
    if (!isCheckoutSession(session)) {
      return NextResponse.json({ error: "INVALID_EVENT_OBJECT" }, { status: 400 });
    }

    const workspaceId =
      session.metadata?.workspaceId ?? session.client_reference_id ?? undefined;
    const userId = session.metadata?.userId ?? undefined;

    if (!workspaceId) {
      return NextResponse.json({ error: "MISSING_WORKSPACE_ID" }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: "MISSING_USER_ID" }, { status: 400 });
    }

    const creditPackId = session.metadata?.creditPackId ?? undefined;
    const amountCents = session.amount_total ?? undefined;
    const currency = session.currency ?? undefined;

    // Obtener el Price ID real: si los line_items no están expandidos en el
    // evento de webhook, recuperarlos mediante la API de Stripe.
    let stripePriceId =
      session.line_items?.data[0]?.price?.id ?? undefined;
    if (!stripePriceId) {
      try {
        const stripe = getStripeClient();
        const lineItems = await stripe.checkout.sessions.listLineItems(
          session.id,
          { limit: 100 },
        );
        stripePriceId =
          lineItems.data[0]?.price?.id ?? undefined;
      } catch {
        // Si falla la recuperación de line_items, continuar sin priceId;
        // la validación posterior rechazará si no se puede verificar.
      }
    }
    const eventCreated = session.created;

    let attemptCount = 0;

    try {
      const claim = await claimStripeWebhookEvent(
        event.id,
        event.type,
        workspaceId,
        event as unknown as Record<string, unknown>,
        signature,
        crypto.createHash('sha256').update(body).digest('hex'),
        true
      );

      if (!claim.claimed) {
        return NextResponse.json({
          ok: true,
          duplicate: true,
          status: claim.status,
        });
      }

      attemptCount = claim.attempt_count;

      const customerId = safeGetCustomerId(session);
      const subscriptionId = safeGetSubscriptionId(session);

      const association = await verifyWorkspaceAssociation({
        workspaceId,
        customerId,
        subscriptionId,
      });

      const isSubscriptionEvent =
        event.type.startsWith("invoice.") ||
        event.type.startsWith("customer.subscription") ||
        event.type === "checkout.session.async_payment_succeeded" ||
        event.type === "checkout.session.completed";

      if (!association.associationVerified && isSubscriptionEvent && subscriptionId) {
        // Asociación pendiente: NO completar el evento. Se deja en estado
        // de procesamiento para que la recuperación lo reintente una vez el
        // customer quede asociado al workspace. Completar aquí perdería el
        // evento sin haber procesado la operación.
        return NextResponse.json(
          { error: "WORKSPACE_ASSOCIATION_NOT_VERIFIED" },
          { status: 403 },
        );
      }

      // Para packs de créditos, también requiere asociación verificada
      const isPack = isCreditPackSession(session);
      if (isPack && !association.associationVerified) {
        // Asociación pendiente: NO completar el evento.
        return NextResponse.json(
          { error: "WORKSPACE_ASSOCIATION_NOT_VERIFIED" },
          { status: 403 },
        );
      }

      const paymentConfirmed = isPaymentConfirmed(session);
      const subscription = session.subscription;

      // === Compra de pack de créditos (one-time payment) ===
      if (isPack && paymentConfirmed && association.associationVerified && creditsToGrantIsValid(creditPackId, amountCents, currency)) {
      if (!creditPackId) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
      }

      // Resolver PaymentIntent completo: puede venir como string (ID) o como
      // objeto expandido. Necesitamos metadata (operationId) para trazabilidad.
      const paymentIntentId = safeGetPaymentIntentId(session);
      let paymentIntent: Stripe.PaymentIntent;
      if (typeof session.payment_intent === "object" && session.payment_intent !== null && "id" in session.payment_intent) {
        paymentIntent = session.payment_intent as Stripe.PaymentIntent;
      } else if (paymentIntentId) {
        const stripe = getStripeClient();
        const fetched = await stripe.paymentIntents.retrieve(paymentIntentId);
        paymentIntent = fetched as Stripe.PaymentIntent;
      } else {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
      }

      return processCreditPackPurchase({
        eventId: event.id,
        attemptCount,
        workspaceId,
        userId,
        paymentIntent,
        creditPackId,
        amountCents,
        currency,
      });
      }

      // === Suscripción recurrente ===
      if (
        event.type === "checkout.session.async_payment_succeeded" ||
        event.type === "checkout.session.completed"
      ) {
        if (
          !paymentConfirmed ||
          !isSubscriptionActive(subscription)
        ) {
          let completed;
          try {
            completed = await completeStripeWebhookEvent(event.id, attemptCount);
          } catch (completeError) {
            return NextResponse.json(
              {
                error: `COMPLETE_RPC_ERROR: ${
                  completeError instanceof Error ? completeError.message : String(completeError)
                }`,
              },
              { status: 500 },
            );
          }
          if (!completed) {
            return NextResponse.json(
              { error: "COMPLETE_RPC_RETURNED_FALSE" },
              { status: 500 },
            );
          }
          return NextResponse.json({ ok: true, skipped: true });
        }

        if (shouldSkipStatusUpdate(association.currentStatus, "active")) {
          let completed;
          try {
            completed = await completeStripeWebhookEvent(event.id, attemptCount);
          } catch (completeError) {
            return NextResponse.json(
              {
                error: `COMPLETE_RPC_ERROR: ${
                  completeError instanceof Error ? completeError.message : String(completeError)
                }`,
              },
              { status: 500 },
            );
          }
          if (!completed) {
            return NextResponse.json(
              { error: "COMPLETE_RPC_RETURNED_FALSE" },
              { status: 500 },
            );
          }
          return NextResponse.json({ ok: true, skipped: true });
        }

        // Rechazar eventos obsoletos por marca de tiempo
        if (isEventStale(eventCreated, association.updatedAt)) {
          let completed;
          try {
            completed = await completeStripeWebhookEvent(event.id, attemptCount);
          } catch (completeError) {
            return NextResponse.json(
              {
                error: `COMPLETE_RPC_ERROR: ${
                  completeError instanceof Error ? completeError.message : String(completeError)
                }`,
              },
              { status: 500 },
            );
          }
          if (!completed) {
            return NextResponse.json(
              { error: "COMPLETE_RPC_RETURNED_FALSE" },
              { status: 500 },
            );
          }
          return NextResponse.json({ ok: true, skipped: true });
        }

        // Validar Price ID, importe y moneda reales de Stripe (no metadata)
        const priceValidation = validateSubscriptionAmount(
          stripePriceId,
          amountCents,
          currency
        );
        if (!priceValidation.valid) {
          try {
            const failResult = await failStripeWebhookEvent(
              event.id,
              attemptCount,
              priceValidation.error ?? "SUBSCRIPTION_VALIDATION_FAILED"
            );
            if (!failResult) {
              return NextResponse.json(
                { error: "FAIL_RPC_RETURNED_FALSE" },
                { status: 500 },
              );
            }
          } catch (failError) {
            return NextResponse.json(
              {
                error: `FAIL_RPC_ERROR: ${
                  failError instanceof Error ? failError.message : String(failError)
                }`,
              },
              { status: 500 },
            );
          }
          return NextResponse.json(
            { error: priceValidation.error ?? "SUBSCRIPTION_VALIDATION_FAILED" },
            { status: 400 }
          );
        }

        const planValue =
          (session.metadata as { plan?: string } | undefined)?.plan;

        if (
          !planValue ||
          (planValue !== "pro" && planValue !== "premium")
        ) {
          try {
            const failResult = await failStripeWebhookEvent(
              event.id,
              attemptCount,
              "MISSING_OR_INVALID_PLAN"
            );
            if (!failResult) {
              return NextResponse.json(
                { error: "FAIL_RPC_RETURNED_FALSE" },
                { status: 500 },
              );
            }
          } catch (failError) {
            return NextResponse.json(
              {
                error: `FAIL_RPC_ERROR: ${
                  failError instanceof Error ? failError.message : String(failError)
                }`,
              },
              { status: 500 },
            );
          }
          return NextResponse.json(
            { error: "MISSING_OR_INVALID_PLAN" },
            { status: 400 }
          );
        }

        await updateStripeWorkspaceBillingAdmin(workspaceId, {
          plan: planValue,
          subscriptionStatus: "active",
          stripeSubscriptionId: typeof subscription === "object" ? subscription.id : subscription,
        });

        // Sincronizar billing solo después de validar plan, importe, moneda
        // y asociación. Nunca antes de completar todas las validaciones.
        await syncWorkspaceBilling(workspaceId, userId ?? "webhook");

        await refreshWorkspacePermissions(workspaceId);

        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true });
      }

      // checkout.session.async_payment_failed
      if (eventType === "checkout.session.async_payment_failed") {
        const isPack = isCreditPackSession(session);
        if (!isPack) {
          await updateStripeWorkspaceBillingAdmin(workspaceId, {
            subscriptionStatus: "payment_failed",
          });
          await syncWorkspaceBilling(workspaceId, userId ?? "webhook");
          await refreshWorkspacePermissions(workspaceId);
        }

        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, failed: true });
      }

    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            message
          );
          if (!failResult) {
            console.error("Webhook fail-status error: FAIL_RPC_RETURNED_FALSE");
          }
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return NextResponse.json({ error: "PROCESSING_FAILED" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  }

  // --- invoice.payment_succeeded ---
  if (eventType === "invoice.payment_succeeded") {
    const invoice = eventObject as Stripe.Invoice;
    if (!isInvoiceObject(invoice)) {
      return NextResponse.json({ error: "INVALID_EVENT_OBJECT" }, { status: 400 });
    }

    const subscriptionId = (invoice as { subscription?: string | null }).subscription;
    const customerId = invoice.customer as string | undefined;

    if (!subscriptionId || !customerId) {
      return NextResponse.json(
        { error: "MISSING_SUBSCRIPTION_OR_CUSTOMER" },
        { status: 400 },
      );
    }

    // Resolver workspace por customer_id de Stripe (no por metadata)
    const db = createSupabaseAdmin();
    const {
      data: billingByCustomer,
      error: billingByCustomerError,
    } = await db
      .from("workspace_billing")
      .select("workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();

    if (billingByCustomerError || !billingByCustomer) {
      return NextResponse.json(
        { error: "WORKSPACE_BILLING_NOT_FOUND" },
        { status: 404 },
      );
    }

    const workspaceId = billingByCustomer.workspace_id;

    // Resolver userId desde workspace_billing o desde metadata de suscripción
    // No exigir userId en metadatos de eventos de invoice.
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
        crypto.createHash('sha256').update(body).digest('hex'),
        true
      );

      if (!claim.claimed) {
        return NextResponse.json({
          ok: true,
          duplicate: true,
          status: claim.status,
        });
      }

      attemptCount = claim.attempt_count;

      // Verificar asociación
      const association = await verifyWorkspaceAssociation({
        workspaceId,
        customerId,
        subscriptionId,
      });

      if (shouldSkipStatusUpdate(association.currentStatus, "active")) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
      }

      // Rechazar eventos de factura obsoletos por marca de tiempo
      if (isEventStale(invoice.created, association.updatedAt)) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
      }

      // Validar líneas de la invoice contra el catálogo autorizado
      const stripeClient = getStripeClient();
      const lineItems = await stripeClient.invoices.listLineItems(invoice.id, {
        limit: 100,
      });
      const invoiceValidation = validateInvoiceLineItems(lineItems.data);
      if (!invoiceValidation.valid) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            "INVOICE_VALIDATION_FAILED"
          );
          if (!failResult) {
            return NextResponse.json(
              { error: "FAIL_RPC_RETURNED_FALSE" },
              { status: 500 },
            );
          }
        } catch (failError) {
          return NextResponse.json(
            {
              error: `FAIL_RPC_ERROR: ${
                failError instanceof Error ? failError.message : String(failError)
              }`,
            },
            { status: 500 },
          );
        }
        return NextResponse.json(
          {
            error: "INVOICE_VALIDATION_FAILED",
            details: invoiceValidation.errors,
          },
          { status: 400 }
        );
      }

      // Validar importe total de la invoice contra el importe esperado
      if (
        invoice.amount_paid === undefined ||
        invoice.amount_paid !== invoiceValidation.totalExpectedAmountCents
      ) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            "INVOICE_AMOUNT_MISMATCH"
          );
          if (!failResult) {
            return NextResponse.json(
              { error: "FAIL_RPC_RETURNED_FALSE" },
              { status: 500 },
            );
          }
        } catch (failError) {
          return NextResponse.json(
            {
              error: `FAIL_RPC_ERROR: ${
                failError instanceof Error ? failError.message : String(failError)
              }`,
            },
            { status: 500 },
          );
        }
        return NextResponse.json(
          {
            error: "INVOICE_AMOUNT_MISMATCH",
            expected: invoiceValidation.totalExpectedAmountCents,
            received: invoice.amount_paid,
          },
          { status: 400 }
        );
      }

      // Validar moneda de la invoice
      if (
        invoice.currency &&
        invoice.currency.toUpperCase() !== "EUR"
      ) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            "INVOICE_CURRENCY_MISMATCH"
          );
          if (!failResult) {
            return NextResponse.json(
              { error: "FAIL_RPC_RETURNED_FALSE" },
              { status: 500 },
            );
          }
        } catch (failError) {
          return NextResponse.json(
            {
              error: `FAIL_RPC_ERROR: ${
                failError instanceof Error ? failError.message : String(failError)
              }`,
            },
            { status: 500 },
          );
        }
        return NextResponse.json(
          { error: "INVOICE_CURRENCY_MISMATCH" },
          { status: 400 }
        );
      }

      // Sincronizar billing solo después de validar la invoice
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
        return NextResponse.json(
          {
            error: `COMPLETE_RPC_ERROR: ${
              completeError instanceof Error ? completeError.message : String(completeError)
            }`,
          },
          { status: 500 },
        );
      }
      if (!completed) {
        return NextResponse.json(
          { error: "COMPLETE_RPC_RETURNED_FALSE" },
          { status: 500 },
        );
      }
      return NextResponse.json({ ok: true });

    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            message
          );
          if (!failResult) {
            console.error("Webhook fail-status error: FAIL_RPC_RETURNED_FALSE");
          }
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return NextResponse.json({ error: "PROCESSING_FAILED" }, { status: 500 });
    }
  }

  // --- invoice.payment_failed ---
  if (eventType === "invoice.payment_failed") {
    const invoice = eventObject as Stripe.Invoice;
    if (!isInvoiceObject(invoice)) {
      return NextResponse.json({ error: "INVALID_EVENT_OBJECT" }, { status: 400 });
    }

    const subscriptionId = (invoice as { subscription?: string | null }).subscription;
    const customerId = invoice.customer as string | undefined;

    if (!subscriptionId) {
      return NextResponse.json(
        { error: "MISSING_SUBSCRIPTION" },
        { status: 400 },
      );
    }

    // Resolver workspace por customer_id de Stripe
    const db = createSupabaseAdmin();
    const {
      data: billingByCustomer,
      error: billingByCustomerError,
    } = await db
      .from("workspace_billing")
      .select("workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at")
      .eq("stripe_customer_id", customerId ?? "")
      .maybeSingle();

    if (billingByCustomerError || !billingByCustomer) {
      return NextResponse.json(
        { error: "WORKSPACE_BILLING_NOT_FOUND" },
        { status: 404 },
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
        crypto.createHash('sha256').update(body).digest('hex'),
        true
      );

      if (!claim.claimed) {
        return NextResponse.json({
          ok: true,
          duplicate: true,
          status: claim.status,
        });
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
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
      }

      // Rechazar eventos de factura fallida obsoletos por marca de tiempo
      if (isEventStale(invoice.created, association.updatedAt)) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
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
        return NextResponse.json(
          {
            error: `COMPLETE_RPC_ERROR: ${
              completeError instanceof Error ? completeError.message : String(completeError)
            }`,
          },
          { status: 500 },
        );
      }
      if (!completed) {
        return NextResponse.json(
          { error: "COMPLETE_RPC_RETURNED_FALSE" },
          { status: 500 },
        );
      }
      return NextResponse.json({ ok: true });

    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            message
          );
          if (!failResult) {
            console.error("Webhook fail-status error: FAIL_RPC_RETURNED_FALSE");
          }
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return NextResponse.json({ error: "PROCESSING_FAILED" }, { status: 500 });
    }
  }

  // --- customer.subscription.deleted ---
  if (eventType === "customer.subscription.deleted") {
    const subscription = eventObject as Stripe.Subscription;
    if (!isSubscriptionObject(subscription)) {
      return NextResponse.json({ error: "INVALID_EVENT_OBJECT" }, { status: 400 });
    }

    const subscriptionId = subscription.id;
    const customerId = subscription.customer as string | undefined;

    if (!subscriptionId) {
      return NextResponse.json(
        { error: "MISSING_SUBSCRIPTION" },
        { status: 400 },
      );
    }

    // Resolver workspace por customer_id
    const db = createSupabaseAdmin();
    const {
      data: billingByCustomer,
      error: billingByCustomerError,
    } = await db
      .from("workspace_billing")
      .select("workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at")
      .eq("stripe_customer_id", customerId ?? "")
      .maybeSingle();

    if (billingByCustomerError || !billingByCustomer) {
      return NextResponse.json(
        { error: "WORKSPACE_BILLING_NOT_FOUND" },
        { status: 404 },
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
        crypto.createHash('sha256').update(body).digest('hex'),
        true
      );

      if (!claim.claimed) {
        return NextResponse.json({
          ok: true,
          duplicate: true,
          status: claim.status,
        });
      }

      attemptCount = claim.attempt_count;

      const association = await verifyWorkspaceAssociation({
        workspaceId,
        customerId,
        subscriptionId,
      });

      if (association.currentStatus === "canceled") {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
      }

      // Rechazar eventos de cancelación obsoletos por marca de tiempo
      if (isEventStale(event.created, association.updatedAt)) {
        let completed;
        try {
          completed = await completeStripeWebhookEvent(event.id, attemptCount);
        } catch (completeError) {
          return NextResponse.json(
            {
              error: `COMPLETE_RPC_ERROR: ${
                completeError instanceof Error ? completeError.message : String(completeError)
              }`,
            },
            { status: 500 },
          );
        }
        if (!completed) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
      }

      await updateStripeWorkspaceBillingAdmin(workspaceId, {
        subscriptionStatus: "canceled",
      });
      await refreshWorkspacePermissions(workspaceId);

      let completed;
      try {
        completed = await completeStripeWebhookEvent(event.id, attemptCount);
      } catch (completeError) {
        return NextResponse.json(
          {
            error: `COMPLETE_RPC_ERROR: ${
              completeError instanceof Error ? completeError.message : String(completeError)
            }`,
          },
          { status: 500 },
        );
      }
      if (!completed) {
        return NextResponse.json(
          { error: "COMPLETE_RPC_RETURNED_FALSE" },
          { status: 500 },
        );
      }
      return NextResponse.json({ ok: true });

    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            message
          );
          if (!failResult) {
            console.error("Webhook fail-status error: FAIL_RPC_RETURNED_FALSE");
          }
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return NextResponse.json({ error: "PROCESSING_FAILED" }, { status: 500 });
    }
  }

  // --- customer.subscription.updated ---
  if (eventType === "customer.subscription.updated") {
    const subscription = eventObject as Stripe.Subscription;
    if (!isSubscriptionObject(subscription)) {
      return NextResponse.json({ error: "INVALID_EVENT_OBJECT" }, { status: 400 });
    }

    const subscriptionId = subscription.id;
    const customerId = subscription.customer as string | undefined;

    if (!subscriptionId) {
      return NextResponse.json(
        { error: "MISSING_SUBSCRIPTION" },
        { status: 400 },
      );
    }

    // Resolver workspace por customer_id
    const db = createSupabaseAdmin();
    const {
      data: billingByCustomer,
      error: billingByCustomerError,
    } = await db
      .from("workspace_billing")
      .select("workspace_id, stripe_customer_id, stripe_subscription_id, subscription_status, updated_at")
      .eq("stripe_customer_id", customerId ?? "")
      .maybeSingle();

    if (billingByCustomerError || !billingByCustomer) {
      return NextResponse.json(
        { error: "WORKSPACE_BILLING_NOT_FOUND" },
        { status: 404 },
      );
    }

    const workspaceId = billingByCustomer.workspace_id;
    const userId =
      (subscription.metadata as Record<string, string> | undefined)?.userId ??
      undefined;

    let attemptCount = 0;

    try {
      const claim = await claimStripeWebhookEvent(
        event.id,
        event.type,
        workspaceId,
        event as unknown as Record<string, unknown>,
        signature,
        crypto.createHash('sha256').update(body).digest('hex'),
        true
      );

      if (!claim.claimed) {
        return NextResponse.json({
          ok: true,
          duplicate: true,
          status: claim.status,
        });
      }

      attemptCount = claim.attempt_count;

      const association = await verifyWorkspaceAssociation({
        workspaceId,
        customerId,
        subscriptionId,
      });

      // Rechazar eventos de actualización obsoletos por marca de tiempo
      if (isEventStale(event.created, association.updatedAt)) {
        const completeResult = await completeStripeWebhookEvent(
          event.id,
          attemptCount
        );
        if (!completeResult) {
          return NextResponse.json(
            { error: "COMPLETE_RPC_RETURNED_FALSE" },
            { status: 500 },
          );
        }
        return NextResponse.json({ ok: true, skipped: true });
      }

      // Si la cancelación está programada (cancel_at_period_end) pero la
      // suscripción sigue activa, mantener estado "active" hasta el final del
      // periodo. La revocación ocurre en customer.subscription.deleted.
      if (subscription.cancel_at_period_end && subscription.status === "active") {
        if (!shouldSkipStatusUpdate(association.currentStatus, "active")) {
          await updateStripeWorkspaceBillingAdmin(workspaceId, {
            subscriptionStatus: "active",
          });
        }
      } else {
        // Preservar el estado real de Stripe: active, trialing, past_due,
        // payment_failed, etc. Nunca convertir trialing a past_due.
        const status = subscription.status;
        if (!shouldSkipStatusUpdate(association.currentStatus, status)) {
          await updateStripeWorkspaceBillingAdmin(workspaceId, {
            subscriptionStatus: status,
          });
        }
      }
      await syncWorkspaceBilling(workspaceId, userId ?? "webhook");
      await refreshWorkspacePermissions(workspaceId);

      const completeResult = await completeStripeWebhookEvent(
        event.id,
        attemptCount
      );
      if (!completeResult) {
        return NextResponse.json(
          { error: "COMPLETE_RPC_RETURNED_FALSE" },
          { status: 500 },
        );
      }
      return NextResponse.json({ ok: true });

    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          const failResult = await failStripeWebhookEvent(
            event.id,
            attemptCount,
            message
          );
          if (!failResult) {
            console.error("Webhook fail-status error: FAIL_RPC_RETURNED_FALSE");
          }
        } catch (failError) {
          console.error("Webhook fail-status error:", failError);
        }
      }

      console.error("Webhook processing error:", error);
      return NextResponse.json({ error: "PROCESSING_FAILED" }, { status: 500 });
    }
  }

// --- Otros eventos desconocidos: aceptar (200) para evitar reintentos ---
  return NextResponse.json({ received: true });
}
