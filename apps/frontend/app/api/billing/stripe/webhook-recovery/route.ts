import { NextResponse } from "next/server";

import { runStripeWebhookRecovery } from "@/core/billing/services/stripe-webhook-recovery.service";

/**
 * Endpoint de recuperación de webhooks de Stripe abandonados.
 *
 * Debe ser invocado por un programador externo (cron/task queue) de forma
 * periódica (ej. cada 5-10 minutos). No es accesible desde el cliente;
 * requiere un header de autorización con CRON_SECRET.
 *
 * Responsabilidad:
 *  1. Escanear eventos en estado 'processing' con lease expirado (>5 min).
 *  2. Reclamarlos mediante claim_stripe_webhook_event.
 *  3. Reprocesarlos usando el payload almacenado en la tabla.
 *  4. Mantener idempotencia de ingresos y efectos secundarios.
 *  5. Marcar como completed o failed según el resultado del reprocesamiento.
 *
 * El programador externo (cron) debe invocar este endpoint periódicamente.
 * No se introduce infraestructura nueva; se usa el cliente Supabase admin
 * existente y las funciones RPC de la base de datos.
 */

export async function POST(request: Request) {
  /*
   * Validar autorización del programador externo.
   * El secreto se configura como variable de entorno CRON_SECRET.
   */

  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || !authHeader) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 },
    );
  }

  const providedToken = authHeader.replace(/^Bearer\s+/i, "");

  if (providedToken !== cronSecret) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    const result = await runStripeWebhookRecovery();

    return NextResponse.json(
      {
        ok: true,
        processed: result.processed,
        recovered: result.recovered,
        failed: result.failed,
        skipped: result.skipped,
        errors: result.errors,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("WEBHOOK_RECOVERY_ERROR", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "UNKNOWN_ERROR",
      },
      { status: 500 },
    );
  }
}
