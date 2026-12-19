/**
 * Scheduler de recuperación de webhooks de Stripe abandonados.
 *
 * Responsabilidad: recuperar eventos de Stripe cuyo procesamiento quedó
 * abandonado en estado 'processing' porque el webhook original falló o
 * porque Stripe no volvió a entregar el evento.
 *
 * No define reglas de concesión ni es dueño del ledger de créditos.
 * Llama a la lógica de recuperación del webhook para cada evento
 * abandonado.
 *
 * El programador externo (cron/task queue) debe invocar este servicio
 * periódicamente (ej. cada 5-10 minutos). No se introduce infraestructura
 * nueva; se usa el cliente Supabase admin existente.
 */

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import Stripe from "stripe";

import { getStripeClient } from "@/core/billing/stripe/stripe.client";
import {
  syncWorkspaceBilling,
} from "@/core/billing/services/billing-sync.service";
import {
  refreshWorkspacePermissions,
} from "@/core/rbac/services/rbac-sync.service";
import {
  verifyWorkspaceAssociation,
  isSubscriptionObject,
  isInvoiceObject,
  isSubscriptionActive,
  isPaymentConfirmed,
  isCreditPackSession,
} from "@/app/api/billing/stripe/webhook-processing.service";
import {
  shouldSkipStatusUpdate,
  validateSubscriptionAmount,
  isEventStale,
  validateInvoiceLineItems,
  safeGetCustomerId,
  safeGetPaymentIntentCustomerId,
  safeGetSubscriptionId,
  safeGetInvoiceCustomerId,
  safeStripeId,
} from "@/app/api/billing/stripe/webhook-pure";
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
 * Valida estructuralmente que eventPayload sea un Stripe.Event válido.
 * Comprueba los campos mínimos requeridos: id, type, data, data.object, created.
 * También verifica coherencia con event_id, event_type y workspace_id almacenados.
 */
function validateStripeEventStructure(
  eventPayload: unknown,
  eventId: string,
  eventType: string,
  workspaceId: string,
): Stripe.Event | null {
  if (!eventPayload || typeof eventPayload !== "object") {
    return null;
  }

  const obj = eventPayload as Record<string, unknown>;

  if (typeof obj.id !== "string" || obj.id !== eventId) {
    return null;
  }

  if (typeof obj.type !== "string" || obj.type !== eventType) {
    return null;
  }

  if (!obj.data || typeof obj.data !== "object") {
    return null;
  }

  const data = obj.data as Record<string, unknown>;
  if (!data.object || typeof data.object !== "object") {
    return null;
  }

  if (typeof obj.created !== "number") {
    return null;
  }

  // Verificar coherencia de workspace_id si existe metadata en data.object
  const dataObject = data.object as Record<string, unknown>;
  if (dataObject.metadata && typeof dataObject.metadata === "object") {
    const metadata = dataObject.metadata as Record<string, unknown>;
    if (metadata.workspaceId && metadata.workspaceId !== workspaceId) {
      return null;
    }
  }

  return obj as unknown as Stripe.Event;
}

export async function runStripeWebhookRecovery(): Promise<{
  processed: number;
  recovered: number;
  failed: number;
  skipped: number;
  errors: Array<{ eventId: string; error: string }>;
}> {
  const db = createSupabaseAdmin();

  const errors: Array<{ eventId: string; error: string }> = [];
  let processed = 0;
  let recovered = 0;
  let failed = 0;
  let skipped = 0;

  /*
   * Obtener eventos en estado 'processing' con lease expirado.
   * Un evento está abandonado si processing_started_at es mayor de 5 minutos.
   */
  const { data: abandonedEvents, error: queryError } = await db
    .from("stripe_webhook_events")
    .select(
      "event_id, event_type, workspace_id, event_payload, webhook_signature, payload_hash, signature_verified, attempt_count, max_attempts, processing_started_at"
    )
    .eq("status", "processing")
    .lt(
      "processing_started_at",
      new Date(Date.now() - 5 * 60 * 1000).toISOString()
    )
    .order("processing_started_at", { ascending: true });

  if (queryError) {
    throw queryError;
  }

  if (!abandonedEvents || abandonedEvents.length === 0) {
    return {
      processed: 0,
      recovered: 0,
      failed: 0,
      skipped: 0,
      errors: [],
    };
  }

  for (const eventRow of abandonedEvents) {
    processed += 1;

    const eventId = eventRow.event_id as string;
    const eventType = eventRow.event_type as string;
    const workspaceId = eventRow.workspace_id as string;
    const eventPayload = eventRow.event_payload as
      | Record<string, unknown>
      | null;
    const webhookSignature = eventRow.webhook_signature as
      | string
      | null;
    const payloadHash = eventRow.payload_hash as string | null;
    const signatureVerified = eventRow.signature_verified as boolean;

    /*
     * Verificar que tenemos el payload del evento para poder reprocesarlo.
     * Sin payload no podemos reconstruir el evento de Stripe.
     */
    if (!eventPayload) {
      const currentAttempts = eventRow.attempt_count as number | null ?? 1;
      try {
        const failResult = await failStripeWebhookEvent(
          eventId,
          currentAttempts,
          "Missing event payload"
        );
        if (!failResult) {
          errors.push({
            eventId,
            error: "FAIL_RPC_RETURNED_FALSE",
          });
        }
      } catch (failError) {
        errors.push({
          eventId,
          error: `FAIL_RPC_ERROR: ${failError instanceof Error ? failError.message : String(failError)}`,
        });
      }
      failed += 1;
      continue;
    }

    /*
     * Verificar integridad del payload almacenado mediante payload_hash.
     *
     * IMPORTANTE: El campo payload_hash se calculó sobre el cuerpo HTTP
     * original (string) en el momento de la recepción del webhook. El
     * campo event_payload se almacena como JSONB en la base de datos.
     * Por tanto:
     *   - NO se puede comparar payload_hash con JSON.stringify(event_payload),
     *     porque las serializaciones pueden diferir (espacios, orden de claves).
     *   - NO se puede recomputar el hash desde event_payload para compararlo
     *     con el valor almacenado, porque el cuerpo original ya no está
     *     disponible.
     *
     * Estrategia: confiamos en signature_verified, que se estableció en el
     * momento de la recepción original comparando el hash del cuerpo HTTP
     * con la firma de Stripe. Si signature_verified es true, el evento fue
     * verificado originalmente. Si es false o null, el evento no puede
     * considerarse íntegro y se rechaza.
     *
     * Los registros históricos cuyo hash se calculó sobre el cuerpo HTTP
     * original mantienen su valor de signature_verified de la recepción.
     * No los reprocesamos como si su hash pudiera verificarse de nuevo.
     */

    /*
     * Verificar que la firma original fue válida en la recepción.
     * Si no se verificó originalmente, no podemos confiar en el evento.
     */
    if (!signatureVerified) {
      errors.push({
        eventId,
        error: "SIGNATURE_NOT_VERIFIED",
      });
      try {
        const currentAttempts = eventRow.attempt_count as number | null ?? 1;
        const failResult = await failStripeWebhookEvent(
          eventId,
          currentAttempts,
          "Signature not verified on original receipt"
        );
        if (!failResult) {
          errors.push({
            eventId,
            error: "FAIL_RPC_RETURNED_FALSE",
          });
        }
      } catch (failError) {
        errors.push({
          eventId,
          error: `FAIL_RPC_ERROR: ${failError instanceof Error ? failError.message : String(failError)}`,
        });
      }
      failed += 1;
      continue;
    }

    /*
     * Reclamar el evento mediante el RPC. Esto verifica el lease
     * expirado y lo marca como processing con un nuevo intento.
     */
    let claim;
    try {
      claim = await claimStripeWebhookEvent(
        eventId,
        eventType,
        workspaceId,
        eventPayload,
        webhookSignature || null,
        payloadHash || null,
        signatureVerified
      );
    } catch (claimError) {
      errors.push({
        eventId,
        error:
          claimError instanceof Error
            ? claimError.message
            : String(claimError),
      });
      skipped += 1;
      continue;
    }

    if (!claim.claimed) {
      // Otro worker lo reclamó o ya está completed/failed
      skipped += 1;
      continue;
    }

    /*
     * Reconstruir y validar estructuralmente el evento de Stripe desde
     * el payload almacenado. NO usamos constructEvent para verificar la
     * firma (ya verificada en recepción original). Validamos los campos
     * mínimos requeridos.
     */
    const stripeEvent = validateStripeEventStructure(
      eventPayload,
      eventId,
      eventType,
      workspaceId,
    );
    if (!stripeEvent) {
      errors.push({
        eventId,
        error: "INVALID_EVENT_PAYLOAD_STRUCTURE",
      });
      try {
        const failResult = await failStripeWebhookEvent(
          eventId,
          claim.attempt_count,
          "Invalid event payload structure on recovery"
        );
        if (!failResult) {
          errors.push({
            eventId,
            error: "FAIL_RPC_RETURNED_FALSE",
          });
        }
      } catch (failError) {
        errors.push({
          eventId,
          error: `FAIL_RPC_ERROR: ${failError instanceof Error ? failError.message : String(failError)}`,
        });
      }
      failed += 1;
      continue;
    }

    /*
     * Reprocesar el evento usando la misma lógica del webhook.
     * Extraemos los datos necesarios del evento reconstruido.
     */
    try {
      await reprocessStripeEvent(stripeEvent, workspaceId);
    } catch (processError) {
      /*
       * Si falla el reprocesamiento, marcar como fallido
       * para que pueda ser reintentado más tarde.
       */
      try {
        const failResult = await failStripeWebhookEvent(
          eventId,
          claim.attempt_count,
          processError instanceof Error
            ? processError.message
            : String(processError)
        );
        if (!failResult) {
          errors.push({
            eventId,
            error: "FAIL_RPC_RETURNED_FALSE",
          });
        }
      } catch (failError) {
        errors.push({
          eventId,
          error: `FAIL_RPC_ERROR: ${failError instanceof Error ? failError.message : String(failError)}`,
        });
      }
      failed += 1;
      continue;
    }

    try {
      const completed = await completeStripeWebhookEvent(
        eventId,
        claim.attempt_count
      );
      if (!completed) {
        errors.push({
          eventId,
          error: "COMPLETE_FAILED",
        });
        failed += 1;
        continue;
      }
    } catch (completeError) {
      errors.push({
        eventId,
        error:
          completeError instanceof Error
            ? completeError.message
            : String(completeError),
      });
      failed += 1;
      continue;
    }

    recovered += 1;
  }

  return {
    processed,
    recovered,
    failed,
    skipped,
    errors,
  };
}

/**
 * Reprocesar un evento de Stripe utilizando la misma lógica del webhook.
 *
 * Esta función es extraída del route.ts para poder reutilizarla
 * tanto en el webhook original como en la recuperación.
 *
 * Clasifica eventos por event.type primero, luego interpreta el objeto
 * con el tipo Stripe correspondiente.
 */
async function reprocessStripeEvent(
  event: Stripe.Event,
  workspaceId: string
): Promise<void> {
  const eventType = event.type;
  const eventObject = event.data.object;

  // === checkout.session.completed, async_payment_succeeded, async_payment_failed ===
  if (
    eventType === "checkout.session.completed" ||
    eventType === "checkout.session.async_payment_succeeded" ||
    eventType === "checkout.session.async_payment_failed"
  ) {
    const session = eventObject as Stripe.Checkout.Session;
    if (
      typeof session !== "object" ||
      session === null ||
      !("metadata" in session) ||
      !("mode" in session)
    ) {
      throw new Error("INVALID_EVENT_OBJECT");
    }

    const sessionWorkspaceId =
      session.metadata?.workspaceId ?? session.client_reference_id ?? undefined;
    const userId = session.metadata?.userId ?? undefined;

    if (!sessionWorkspaceId) {
      throw new Error("MISSING_WORKSPACE_ID");
    }

    // Validar que el workspaceId del evento coincide con el del evento recuperado
    if (sessionWorkspaceId !== workspaceId) {
      throw new Error("WORKSPACE_ID_MISMATCH");
    }

    if (!userId) {
      throw new Error("MISSING_USER_ID");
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
      throw new Error("WORKSPACE_ASSOCIATION_NOT_VERIFIED");
    }

    const paymentConfirmed = isPaymentConfirmed(session);
    const subscription = session.subscription;
    // Una suscripción creada en checkout puede estar en active o trialing.
    // Ambos estados otorgan acceso según la política de suscripción.
    const subscriptionEligible =
      subscription !== null &&
      subscription !== undefined &&
      typeof subscription === "object" &&
      (subscription.status === "active" || subscription.status === "trialing");
    const isPack = isCreditPackSession(session);

    // === Compra de pack de créditos (one-time payment) ===
    // Usar createStripeCreditPurchasePending / completeStripeCreditPurchase
    // para idempotencia y trazabilidad financiera.
    if (isPack && paymentConfirmed && association.associationVerified && creditsToGrantIsValid(creditPackId, amountCents, currency)) {
      const validation = validateCreditPack(creditPackId, amountCents, currency);

      if (!validation.valid) {
        throw new Error(validation.error);
      }

      // Validar membresía antes de conceder créditos
      const memberCheck = await getWorkspaceCreditsAdmin(workspaceId, userId);
      if (!memberCheck) {
        throw new Error("WORKSPACE_ACCESS_DENIED");
      }

      // Crear compra pendiente con proveedorPaymentId estable (PaymentIntent ID)
      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : (session.payment_intent as Stripe.PaymentIntent)?.id ?? null;

      if (!paymentIntentId) {
        throw new Error("MISSING_PAYMENT_INTENT");
      }

      const purchaseResult = await createStripeCreditPurchasePending({
        userId,
        workspaceId,
        providerPaymentId: paymentIntentId,
        amountCents: amountCents ?? 0,
        currency: currency ?? "EUR",
        metadata: {
          creditPackId,
          eventId: event.id,
          ...(session.metadata?.operationId
            ? { operationId: session.metadata.operationId }
            : {}),
        },
      });

      // Si ya está completada, no volver a conceder créditos (idempotencia)
      if (purchaseResult.status === "completed") {
        return;
      }

      await grantWorkspaceCreditsAdmin(
        workspaceId,
        userId,
        validation.credits,
        "purchase_grant",
        purchaseResult.idempotencyKey,
        "purchased",
      );

      // Completar la compra solo después de confirmar la concesión
      await completeStripeCreditPurchase(purchaseResult.idempotencyKey);

      return;
    }

    // === Suscripción recurrente ===
    if (
      event.type === "checkout.session.async_payment_succeeded" ||
      event.type === "checkout.session.completed"
    ) {
      if (!paymentConfirmed || !subscriptionEligible) {
        return; // No hay nada que hacer si no hay pago confirmado o suscripción elegible
      }

      if (shouldSkipStatusUpdate(association.currentStatus, "active")) {
        return;
      }

      // Rechazar eventos obsoletos por marca de tiempo
      if (isEventStale(eventCreated, association.updatedAt)) {
        return;
      }

      // Validar Price ID, importe y moneda reales de Stripe (no metadata) (R-2, R-16)
      const priceValidation = validateSubscriptionAmount(
        stripePriceId,
        amountCents,
        currency
      );
      if (!priceValidation.valid) {
        throw new Error(priceValidation.error || "SUBSCRIPTION_VALIDATION_FAILED");
      }

      await updateStripeWorkspaceBillingAdmin(workspaceId, {
        subscriptionStatus: "active",
        stripeSubscriptionId: typeof subscription === "object" ? subscription.id : subscription,
      });

      // Sincronizar billing solo después de validar todo y actualizar estado.
      await syncWorkspaceBilling(workspaceId, userId ?? "webhook");

      await refreshWorkspacePermissions(workspaceId);
      return;
    }

    // checkout.session.async_payment_failed
    if (eventType === "checkout.session.async_payment_failed") {
      await updateStripeWorkspaceBillingAdmin(workspaceId, {
        subscriptionStatus: "payment_failed",
      });
      await syncWorkspaceBilling(workspaceId, userId ?? "webhook");
      await refreshWorkspacePermissions(workspaceId);
      return;
    }

    return; // Otros eventos de checkout: ignorar
  }

  // === payment_intent.succeeded ===
  if (eventType === "payment_intent.succeeded") {
    const paymentIntent = eventObject as Stripe.PaymentIntent;
    if (!isPaymentIntentObject(paymentIntent)) {
      throw new Error("INVALID_EVENT_OBJECT");
    }

    const workspaceId =
      paymentIntent.metadata?.workspaceId ?? undefined;
    const userId = paymentIntent.metadata?.userId ?? undefined;
    const creditPackId = paymentIntent.metadata?.creditPackId ?? undefined;
    const amountCents = paymentIntent.amount ?? undefined;
    const currency = paymentIntent.currency ?? undefined;
    const customerId = safeGetPaymentIntentCustomerId(paymentIntent);

    if (!workspaceId || !userId) {
      throw new Error("MISSING_WORKSPACE_OR_USER_ID");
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
      throw new Error("WORKSPACE_BILLING_NOT_FOUND");
    }

    const resolvedWorkspaceId = billingByCustomer.workspace_id;
    if (resolvedWorkspaceId !== workspaceId) {
      throw new Error("WORKSPACE_ID_MISMATCH");
    }

    // Validar importe y moneda reales de Stripe (no metadata)
    if (creditPackId) {
      const validation = validateCreditPack(creditPackId, amountCents, currency);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      // Validar membresía antes de conceder créditos
      const memberCheck = await getWorkspaceCreditsAdmin(workspaceId, userId);
      if (!memberCheck) {
        throw new Error("WORKSPACE_ACCESS_DENIED");
      }

      // Idempotencia: no conceder créditos dos veces para el mismo PaymentIntent
      const purchaseResult = await createStripeCreditPurchasePending({
        userId,
        workspaceId,
        providerPaymentId: paymentIntent.id,
        amountCents: amountCents ?? 0,
        currency: currency ?? "EUR",
        metadata: {
          creditPackId,
          eventId: event.id,
          ...(paymentIntent.metadata?.operationId
            ? { operationId: paymentIntent.metadata.operationId }
            : {}),
        },
      });

      // Si ya está completada, no volver a conceder créditos (idempotencia)
      if (purchaseResult.status === "completed") {
        return;
      }

      // Conceder créditos mediante RPC con clave idempotente estable
      await grantWorkspaceCreditsAdmin(
        workspaceId,
        userId,
        validation.credits,
        "purchase_grant",
        purchaseResult.idempotencyKey,
        "purchased",
      );

      // Completar la compra solo después de confirmar la concesión
      await completeStripeCreditPurchase(purchaseResult.idempotencyKey);
      return;
    }

    // Para PaymentIntents no relacionados con packs (ej. suscripciones con SCA),
    // el estado de suscripción se gestiona mediante checkout.session.completed
    return;
  }

  // === payment_intent.payment_failed ===
  if (eventType === "payment_intent.payment_failed") {
    const paymentIntent = eventObject as Stripe.PaymentIntent;
    if (!isPaymentIntentObject(paymentIntent)) {
      throw new Error("INVALID_EVENT_OBJECT");
    }

    const workspaceId =
      paymentIntent.metadata?.workspaceId ?? undefined;
    const userId = paymentIntent.metadata?.userId ?? undefined;

    if (!workspaceId || !userId) {
      throw new Error("MISSING_WORKSPACE_OR_USER_ID");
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
      throw new Error("WORKSPACE_BILLING_NOT_FOUND");
    }

    const resolvedWorkspaceId = billingByCustomer.workspace_id;
    if (resolvedWorkspaceId !== workspaceId) {
      throw new Error("WORKSPACE_ID_MISMATCH");
    }

    // Registrar intento de pago fallido (solo para trazabilidad, no bloquear).
    // Un pack es un pago único: no toca subscription_status.
    return;
  }

  // === payment_intent.processing ===
  if (eventType === "payment_intent.processing") {
    // Estado intermedio: no hay acción requerida.
    // El pago se confirmará con payment_intent.succeeded
    // o fallará con payment_intent.payment_failed.
    return;
  }

  // --- invoice.payment_succeeded ---
  if (eventType === "invoice.payment_succeeded") {
    const invoice = eventObject as Stripe.Invoice;
    if (!isInvoiceObject(invoice)) {
      throw new Error("INVALID_EVENT_OBJECT");
    }

    const subscriptionId = (invoice as { subscription?: string | null }).subscription;
    const customerId = safeGetInvoiceCustomerId(invoice);

    if (!subscriptionId || !customerId) {
      return;
    }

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
      throw new Error("WORKSPACE_BILLING_NOT_FOUND");
    }

    const resolvedWorkspaceId = billingByCustomer.workspace_id;
    const userId =
      (invoice.metadata as Record<string, string> | undefined)?.userId ??
      undefined;

    // Validar que el workspace del evento recuperado coincida
    if (resolvedWorkspaceId !== workspaceId) {
      throw new Error("WORKSPACE_ID_MISMATCH");
    }

    const association = await verifyWorkspaceAssociation({
      workspaceId,
      customerId,
      subscriptionId,
    });

    await syncWorkspaceBilling(workspaceId, userId ?? "webhook");

    if (shouldSkipStatusUpdate(association.currentStatus, "active")) {
      return;
    }

    // Rechazar eventos de factura obsoletos por marca de tiempo
    if (isEventStale(invoice.created, association.updatedAt)) {
      return;
    }

    // Validar líneas de la invoice contra el catálogo autorizado
    const stripeClient = getStripeClient();
    const lineItems = await stripeClient.invoices.listLineItems(invoice.id, {
      limit: 100,
    });
    const invoiceValidation = validateInvoiceLineItems(lineItems.data);
    if (!invoiceValidation.valid) {
      throw new Error("INVOICE_VALIDATION_FAILED");
    }

    // Validar importe total de la invoice contra el importe esperado
    if (
      invoice.amount_paid === undefined ||
      invoice.amount_paid !== invoiceValidation.totalExpectedAmountCents
    ) {
      throw new Error("INVOICE_AMOUNT_MISMATCH");
    }

    // Validar moneda de la invoice
    if (
      invoice.currency &&
      invoice.currency.toUpperCase() !== "EUR"
    ) {
      throw new Error("INVOICE_CURRENCY_MISMATCH");
    }

    await updateStripeWorkspaceBillingAdmin(workspaceId, {
      subscriptionStatus: "active",
      stripeSubscriptionId: subscriptionId,
    });
    await refreshWorkspacePermissions(workspaceId);
    return;
  }

  // --- invoice.payment_failed ---
  if (eventType === "invoice.payment_failed") {
    const invoice = eventObject as Stripe.Invoice;
    if (!isInvoiceObject(invoice)) {
      throw new Error("INVALID_EVENT_OBJECT");
    }

    const subscriptionId = (invoice as { subscription?: string | null }).subscription;
    const customerId = safeGetInvoiceCustomerId(invoice);

    if (!subscriptionId) {
      return;
    }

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
      throw new Error("WORKSPACE_BILLING_NOT_FOUND");
    }

    const resolvedWorkspaceId = billingByCustomer.workspace_id;

    if (resolvedWorkspaceId !== workspaceId) {
      throw new Error("WORKSPACE_ID_MISMATCH");
    }

    const association = await verifyWorkspaceAssociation({
      workspaceId,
      customerId,
      subscriptionId,
    });

    if (shouldSkipStatusUpdate(association.currentStatus, "past_due")) {
      return;
    }

    // Rechazar eventos de factura fallida obsoletos por marca de tiempo
    if (isEventStale(invoice.created, association.updatedAt)) {
      return;
    }

    await updateStripeWorkspaceBillingAdmin(workspaceId, {
      subscriptionStatus: "past_due",
      stripeSubscriptionId: subscriptionId,
    });
    await refreshWorkspacePermissions(workspaceId);
    return;
  }

  // --- customer.subscription.deleted ---
  if (eventType === "customer.subscription.deleted") {
    const subscription = eventObject as Stripe.Subscription;
    if (!isSubscriptionObject(subscription)) {
      throw new Error("INVALID_EVENT_OBJECT");
    }

    const subscriptionId = subscription.id;
    const customerId = safeStripeId(subscription.customer);

    if (!subscriptionId) {
      return;
    }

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
      throw new Error("WORKSPACE_BILLING_NOT_FOUND");
    }

    const resolvedWorkspaceId = billingByCustomer.workspace_id;

    if (resolvedWorkspaceId !== workspaceId) {
      throw new Error("WORKSPACE_ID_MISMATCH");
    }

    const association = await verifyWorkspaceAssociation({
      workspaceId,
      customerId,
      subscriptionId,
    });

    if (association.currentStatus === "canceled") {
      return;
    }

    // Rechazar eventos de cancelación obsoletos por marca de tiempo
    if (isEventStale(event.created, association.updatedAt)) {
      return;
    }

    await updateStripeWorkspaceBillingAdmin(workspaceId, {
      subscriptionStatus: "canceled",
    });
    await refreshWorkspacePermissions(workspaceId);
    return;
  }

  // --- customer.subscription.updated ---
  if (eventType === "customer.subscription.updated") {
    const subscription = eventObject as Stripe.Subscription;
    if (!isSubscriptionObject(subscription)) {
      throw new Error("INVALID_EVENT_OBJECT");
    }

    const subscriptionId = subscription.id;
    const customerId = safeStripeId(subscription.customer);

    if (!subscriptionId) {
      return;
    }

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
      throw new Error("WORKSPACE_BILLING_NOT_FOUND");
    }

    const resolvedWorkspaceId = billingByCustomer.workspace_id;
    const userId =
      (subscription.metadata as Record<string, string> | undefined)?.userId ??
      undefined;

    if (resolvedWorkspaceId !== workspaceId) {
      throw new Error("WORKSPACE_ID_MISMATCH");
    }

    const association = await verifyWorkspaceAssociation({
      workspaceId,
      customerId,
      subscriptionId,
    });

    // Rechazar eventos de actualización obsoletos por marca de tiempo
    if (isEventStale(event.created, association.updatedAt)) {
      return;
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
      // Preservar el estado real de Stripe: active, trialing, past_due, etc.
      // Nunca convertir trialing a past_due.
      const status =
        subscription.status === "active" || subscription.status === "trialing"
          ? subscription.status
          : "past_due";
      if (!shouldSkipStatusUpdate(association.currentStatus, status)) {
        await updateStripeWorkspaceBillingAdmin(workspaceId, {
          subscriptionStatus: status,
        });
      }
    }
    await syncWorkspaceBilling(workspaceId, userId ?? "webhook");
    await refreshWorkspacePermissions(workspaceId);
    return;
  }

  // Otros eventos desconocidos: ignorar
}
