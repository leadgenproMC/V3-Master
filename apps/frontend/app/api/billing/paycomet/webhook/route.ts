import { NextResponse } from "next/server";

import {
  getActivePaymentProvider,
  getActivePaymentProviderName,
  isProviderConfigured,
} from "@/core/billing/providers/payment-provider.factory";
import {
  claimStripeWebhookEvent,
  completeStripeWebhookEvent,
  failStripeWebhookEvent,
} from "@/core/repositories/billing.repository";
import { grantWorkspaceCredits } from "@/core/repositories/credits.repository";
import { getWorkspaceCredits } from "@/core/credits/repositories/credits.repository";

/**
 * Webhook de notificaciones PAYCOMET (Banco Sabadell TPV Virtual).
 *
 * ESTADO: Placeholder de preparación. No se procesan notificaciones reales
 * hasta que se disponga de credenciales y la documentación oficial de PAYCOMET.
 *
 * Diseño previsto:
 *   - Recibe notificaciones de servidor a servidor de PAYCOMET.
 *   - Verifica firma de notificación (pendiente de formato oficial).
 *   - Usa el mismo patrón de idempotencia (claim/complete/fail) que Stripe.
 *   - Concede créditos mediante grantWorkspaceCredits (autoridad única).
 *   - Nunca expone datos de tarjeta; PAYCOMET gestiona su propio TPV.
 *
 * Las funciones claimStripeWebhookEvent / completeStripeWebhookEvent /
 * failStripeWebhookEvent son provider-agnostic en nivel de base de datos
 * (solo rastrean IDs de evento), a pesar de llevar "stripe" en el nombre.
 */

export async function POST(req: Request) {
  try {
    const providerName = getActivePaymentProviderName?.();

    if (providerName !== "paycomet") {
      return NextResponse.json(
        { error: "PAYCOMET_NOT_ACTIVE_PROVIDER" },
        { status: 404 }
      );
    }

    const provider = getActivePaymentProvider();

    if (!isProviderConfigured("paycomet")) {
      return NextResponse.json(
        { error: "PAYCOMET_NOT_CONFIGURED" },
        { status: 503 }
      );
    }

    const body = await req.text();
    const signature = req.headers.get("paycomet-signature") ??
      req.headers.get("signature") ??
      null;

    if (!signature) {
      return NextResponse.json(
        { error: "MISSING_SIGNATURE" },
        { status: 400 }
      );
    }

    const signatureValid = await provider.verifyWebhookSignature(
      body,
      signature
    );

    if (!signatureValid) {
      return NextResponse.json(
        { error: "INVALID_SIGNATURE" },
        { status: 400 }
      );
    }

    let parsedEvent;

    try {
      parsedEvent = await provider.parseWebhookEvent(body, signature);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "PAYCOMET_INTEGRATION_PENDING"
      ) {
        // Integración aún no implementada; aceptar el webhook para evitar
        // reintentos de PAYCOMET hasta que se implemente.
        return NextResponse.json({ received: true });
      }
      throw error;
    }

    const {
      eventId,
      eventType,
      workspaceId,
      userId,
      creditPackId,
      creditsToGrant,
      isSubscription,
      paymentConfirmed,
    } = parsedEvent;

    if (!workspaceId) {
      return NextResponse.json(
        { error: "MISSING_WORKSPACE_ID" },
        { status: 400 }
      );
    }

    let attemptCount = 0;

    try {
      const claim = await claimStripeWebhookEvent(
        eventId,
        eventType,
        workspaceId,
        JSON.parse(body),
        signature,
        "",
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

      // --- Pago único de pack de créditos ---
      if (
        creditPackId &&
        paymentConfirmed &&
        creditsToGrant &&
        userId
      ) {
        // Validar membresía antes de conceder créditos (H-14)
        const {
          data: memberCheck,
          error: memberError,
        } = await getWorkspaceCredits(workspaceId, userId);

        if (memberError || !memberCheck) {
          await completeStripeWebhookEvent(eventId, attemptCount);
          return NextResponse.json(
            { error: "WORKSPACE_ACCESS_DENIED" },
            { status: 403 }
          );
        }

        const grantResult = await grantWorkspaceCredits(
          workspaceId,
          userId,
          creditsToGrant,
          "purchase",
          `paycomet:${eventId}`
        );

        await completeStripeWebhookEvent(eventId, attemptCount);

        return NextResponse.json({
          ok: true,
          creditsGranted: grantResult,
        });
      }

      // --- Suscripción recurrente ---
      if (isSubscription && paymentConfirmed) {
        // La activación de suscripción se sincroniza mediante billing-sync
        // y updateWorkspaceSubscription (mismo patrón que Stripe).
        // Implementar cuando se disponga de credenciales PAYCOMET.
      }

      // --- Pago fallido ---
      if (!paymentConfirmed) {
        // No activar plan ni conceder créditos
      }

      await completeStripeWebhookEvent(eventId, attemptCount);

      return NextResponse.json({ ok: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "unknown";

      if (attemptCount > 0) {
        try {
          await failStripeWebhookEvent(eventId, attemptCount, message);
        } catch (failError) {
          console.error("PAYCOMET webhook fail-status error:", failError);
        }
      }

      console.error("PAYCOMET webhook processing error:", error);
      return NextResponse.json(
        { error: "PROCESSING_FAILED" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("PAYCOMET webhook error:", error);

    if (error instanceof Error && error.message === "UNAUTHENTICATED") {
      return NextResponse.json(
        { error: "UNAUTHENTICATED" },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { error: "WEBHOOK_FAILED" },
      { status: 500 }
    );
  }
}
