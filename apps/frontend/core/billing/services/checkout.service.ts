/**
 * Servicio compartido de checkout para LeadGenPro V3.
 *
 * Contiene toda la lógica de negocio para:
 * - Creación de suscripciones recurrentes (PRO/PREMIUM) mediante Stripe Subscription
 * - Creación de pagos únicos (packs de créditos) mediante Stripe PaymentIntent
 * - Gestión de clientes de Stripe (getOrCreateStripeCustomer)
 * - Validación de planes, intervalos y métodos de pago
 *
 * Ambas rutas de checkout (app/api/billing/checkout y app/[locale]/api/billing/checkout)
 * delegan en este servicio para evitar duplicación de lógica.
 */

import { NextResponse } from "next/server";
import { getServerContext, type ServerContext } from "@/core/context/server-context";
import {
  getActivePaymentProvider,
  getActivePaymentProviderName,
  isProviderConfigured,
} from "@/core/billing/providers/payment-provider.factory";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { CREDIT_PACKS } from "@/core/billing/services/credit-pack.catalog";
import Stripe from "stripe";
import { getStripeClient } from "@/core/billing/stripe/stripe.client";
import { STRIPE_PRICE_IDS } from "@/core/billing/stripe/stripe.plans";

type CheckoutBody = {
  plan?: unknown;
  interval?: unknown;
  payment_method_types?: unknown;
  creditPackId?: unknown;
  paymentMethod?: unknown;
  paymentMethodId?: unknown;
  operationId?: unknown;
};

const VALID_PLANS: readonly ["pro", "premium"] = ["pro", "premium"];
const VALID_INTERVALS: readonly ["month", "quarter", "year"] = [
  "month",
  "quarter",
  "year",
];
const VALID_PAYMENT_METHODS: readonly ["card"] = ["card"];

function isValidPlan(value: unknown): value is "pro" | "premium" {
  return value === "pro" || value === "premium";
}

function isValidInterval(
  value: unknown
): value is "month" | "quarter" | "year" {
  return value === "month" || value === "quarter" || value === "year";
}

function isValidPaymentMethod(
  value: unknown
): value is "card" {
  return value === "card";
}

/**
 * Genera una clave de idempotencia estable para cada operación de checkout.
 *
 * Para suscripciones: la clave incluye workspaceId + plan + interval + operationId,
 * permitiendo re-suscribirse tras cancelación porque operationId cambia en cada
 * nuevo intento de compra. Reintentos del mismo intento usan el mismo operationId
 * y se deduplican.
 *
 * Para packs: la clave incluye workspaceId + creditPackId + operationId, permitiendo
 * re-comprar el mismo pack en el futuro porque operationId cambia en cada nueva compra.
 *
 * NO se usa Date.now() ni crypto.randomUUID() como clave completa porque generarían
 * claves diferentes en cada reintento, provocando duplicados.
 * El operationId es proporcionado por el frontend y se genera una vez por intento
 * de checkout, reutilizándose en reintentos de esa misma operación.
 */
function makeIdempotencyKey(prefix: string, ...parts: string[]): string {
  return [prefix, ...parts].join("_");
}

/**
 * Valida que un operationId tenga formato UUID v4 válido.
 */
function isValidOperationId(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(value);
}

/**
 * Obtiene el stripe_customer_id existente para el workspace o crea uno nuevo.
 * Nunca duplica customers de Stripe para el mismo workspace.
 *
 * Usa una clave de idempotencia de Stripe basada en workspaceId para evitar
 * crear clientes duplicados ante solicitudes concurrentes o reintentos.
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
    }, {
      idempotencyKey: makeIdempotencyKey("customer", workspaceId),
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

/**
 * Crea una suscripción recurrente de Stripe cuando se usa Stripe Elements
 * (paymentMethodId proporcionado). No usa PaymentIntent: las suscripciones
 * requieren una entidad Subscription de Stripe.
 */
async function createSubscription(
  stripe: Stripe,
  workspaceId: string,
  userId: string,
  paymentMethodId: string,
  plan: "pro" | "premium",
  interval: "month" | "quarter" | "year",
  operationId: string,
): Promise<Stripe.Subscription> {
  const customerId = await getOrCreateStripeCustomer(stripe, workspaceId, userId);

  // Adjuntar el método de pago al customer
  await stripe.paymentMethods.attach(paymentMethodId, {
    customer: customerId,
  });

  // Establecer como método predeterminado para facturación futura
  await stripe.customers.update(customerId, {
    invoice_settings: { default_payment_method: paymentMethodId },
  });

  const priceKey = `${plan}-${interval}` as keyof typeof STRIPE_PRICE_IDS;
  const stripePriceId = STRIPE_PRICE_IDS[priceKey];

  if (!stripePriceId) {
    throw new Error(
      `STRIPE_PRICE_${plan.toUpperCase()}_${interval.toUpperCase()}_NOT_CONFIGURED`,
    );
  }

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: stripePriceId }],
    payment_behavior: "default_incomplete",
    expand: ["latest_invoice.payment_intent"],
    metadata: {
      workspaceId,
      userId,
      plan,
      interval,
      operationId,
    },
  }, {
    idempotencyKey: makeIdempotencyKey("sub", workspaceId, plan, interval, operationId),
  });

  return subscription;
}

/**
 * Crea un PaymentIntent para pago único (packs de créditos).
 * Los PaymentIntents son válidos únicamente para operaciones de pago único.
 */
async function createPaymentIntentForPack(
  stripe: Stripe,
  workspaceId: string,
  userId: string,
  paymentMethodId: string,
  creditPackId: string,
  operationId: string,
  locale?: string,
): Promise<Stripe.PaymentIntent> {
  const appUrl = process.env.APP_URL;
  if (!appUrl) {
    throw new Error("APP_URL_NOT_CONFIGURED");
  }

  const customerId = await getOrCreateStripeCustomer(stripe, workspaceId, userId);

  const pack = CREDIT_PACKS[creditPackId];
  if (!pack || !pack.available) {
    throw new Error("CREDIT_PACK_NOT_AVAILABLE");
  }

  const amount = Math.round(pack.price * 100);
  const currency = pack.currency.toLowerCase();

  const paymentIntent =
    await stripe.paymentIntents.create({
      amount,
      currency,
      customer: customerId,
      payment_method: paymentMethodId,
      confirm: true,
      return_url: `${appUrl.replace(/\/+$/, "")}/${locale ? `/${locale}` : ""}/billing/success`,
      metadata: {
        workspaceId,
        userId,
        creditPackId,
        operationId,
      },
    }, {
      idempotencyKey: makeIdempotencyKey("pack", workspaceId, creditPackId, operationId),
    });

  return paymentIntent;
}

interface CheckoutHandlerContext extends ServerContext {
  req: Request;
}

/**
 * Handler principal del checkout. Ambas rutas (con y sin locale) delegan aquí.
 */
export async function handleCheckoutRequest(
  context: ServerContext,
  req: Request,
  locale?: string,
): Promise<NextResponse> {
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "WORKSPACE_BILLING_PERMISSION_DENIED" },
      { status: 403 }
    );
  }

  const provider = getActivePaymentProvider();
  const providerName = getActivePaymentProviderName();

  if (!provider.isConfigured()) {
    return NextResponse.json(
      {
        error: `PAYMENT_PROVIDER_NOT_CONFIGURED`,
        provider: providerName,
      },
      { status: 503 }
    );
  }

  const appUrl = process.env.APP_URL;

  if (!appUrl) {
    return NextResponse.json(
      { error: "APP_URL_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  let body: CheckoutBody = {};

  try {
    body = (await req.json()) as CheckoutBody;
  } catch {
    return NextResponse.json(
      { error: "INVALID_REQUEST_BODY" },
      { status: 400 }
    );
  }

  const plan = body.plan;
  const interval = body.interval;
  const creditPackId = body.creditPackId;
  const paymentMethodId = body.paymentMethodId as string | undefined;
  const operationId = body.operationId as string | undefined;

  // Validar que el cliente haya enviado un operationId válido (UUID v4)
  if (!operationId || !isValidOperationId(operationId)) {
    return NextResponse.json(
      { error: "OPERATION_ID_REQUIRED" },
      { status: 400 }
    );
  }

  const paymentMethodFromBody = body.paymentMethod as string | undefined;
  const paymentMethodTypesFromBody = body.payment_method_types as
    string[] | undefined;
  const paymentMethod =
    paymentMethodFromBody || paymentMethodTypesFromBody?.[0];

  const stripe = getStripeClient();

  if (paymentMethodId) {
    if (!isValidPaymentMethod(paymentMethod)) {
      return NextResponse.json(
        { error: "PAYMENT_METHOD_INVALID" },
        { status: 400 }
      );
    }

    // === Compra de pack de créditos (pago único) ===
    if (creditPackId) {
      if (typeof creditPackId !== "string") {
        return NextResponse.json(
          { error: "CREDIT_PACK_ID_INVALID" },
          { status: 400 }
        );
      }

      const pack = CREDIT_PACKS[creditPackId];
      if (!pack || !pack.available) {
        return NextResponse.json(
          { error: "CREDIT_PACK_NOT_AVAILABLE" },
          { status: 400 }
        );
      }

      const paymentIntent = await createPaymentIntentForPack(
        stripe,
        context.workspaceId,
        context.userId,
        paymentMethodId,
        creditPackId,
        operationId,
        locale,
      );

      // Si el PaymentIntent requiere autenticación (SCA/3DS), devolver
      // clientSecret para que el frontend confirme con Stripe.js
      if (paymentIntent.status === "requires_action") {
        return NextResponse.json({
          requiresAction: true,
          clientSecret: paymentIntent.client_secret,
          paymentIntentId: paymentIntent.id,
          creditPackId,
          paymentMethod: "card",
        }, { status: 202 });
      }

      if (paymentIntent.status === "succeeded") {
        return NextResponse.json({
          success: true,
          provider: "stripe",
          paymentIntentId: paymentIntent.id,
          creditPackId,
          paymentMethod: "card",
        });
      }

      return NextResponse.json(
        { error: "PAYMENT_NOT_CONFIRMED" },
        { status: 402 }
      );
    }

    // === Suscripción recurrente ===
    if (!isValidPlan(plan)) {
      return NextResponse.json(
        { error: "PLAN_INVALID" },
        { status: 400 }
      );
    }

    if (!isValidInterval(interval)) {
      return NextResponse.json(
        { error: "INTERVAL_INVALID" },
        { status: 400 }
      );
    }

    // Comprobar si ya existe una suscripción activa o trialing para este
    // workspace. No crear una suscripción duplicada ni modificar una LIVE.
    const admin = createSupabaseAdmin();
    const { data: existingBilling, error: existingBillingError } = await admin
      .from("workspace_billing")
      .select("stripe_subscription_id, subscription_status, plan")
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();

    if (existingBillingError) {
      return NextResponse.json(
        { error: "CHECKOUT_BILLING_QUERY_FAILED" },
        { status: 500 }
      );
    }

    if (existingBilling) {
      const existingStatus = existingBilling.subscription_status;
      const isExistingEligible =
        existingStatus === "active" || existingStatus === "trialing";
      if (isExistingEligible) {
        return NextResponse.json(
          {
            error: "SUBSCRIPTION_ALREADY_ELIGIBLE",
            detail:
              "El workspace ya tiene una suscripción activa o en periodo de prueba. No se crea una suscripción duplicada.",
            existingStatus,
            existingPlan: existingBilling.plan,
            existingSubscriptionId: existingBilling.stripe_subscription_id ?? null,
          },
          { status: 409 }
        );
      }
    }

    const subscription = await createSubscription(
      stripe,
      context.workspaceId,
      context.userId,
      paymentMethodId,
      plan as "pro" | "premium",
      interval as "month" | "quarter" | "year",
      operationId,
    );

    // Si la suscripción requiere acción (SCA/3DS), devolver client_secret
    if (subscription.status === "incomplete") {
      const latestInvoice = subscription.latest_invoice as
        | Stripe.Invoice
        | string
        | null;
      const paymentIntent =
        latestInvoice &&
        typeof latestInvoice === "object"
          ? ((latestInvoice as unknown) as { payment_intent?: Stripe.PaymentIntent | string | null })
              .payment_intent
          : null;

      if (paymentIntent && typeof paymentIntent === "object") {
        return NextResponse.json({
          requiresAction: true,
          clientSecret: paymentIntent.client_secret,
          subscriptionId: subscription.id,
          plan,
          interval,
          paymentMethod: "card",
        }, { status: 202 });
      }
    }

    if (subscription.status === "active") {
      return NextResponse.json({
        success: true,
        provider: "stripe",
        subscriptionId: subscription.id,
        plan,
        interval,
        paymentMethod: "card",
      });
    }

    return NextResponse.json(
      { error: "SUBSCRIPTION_NOT_ACTIVE", status: subscription.status },
      { status: 402 }
    );
  }

  // === Sin paymentMethodId: usar Checkout Session (redirect a Stripe) ===
    if (paymentMethod === "card") {
      if (creditPackId) {
      if (typeof creditPackId !== "string") {
        return NextResponse.json(
          { error: "CREDIT_PACK_ID_INVALID" },
          { status: 400 }
        );
      }

      const pack = CREDIT_PACKS[creditPackId];
      if (!pack || !pack.available) {
        return NextResponse.json(
          { error: "CREDIT_PACK_NOT_AVAILABLE" },
          { status: 400 }
        );
      }

      const result = await provider.createCheckoutSession({
        workspaceId: context.workspaceId,
        userId: context.userId,
        creditPackId,
        paymentMethodTypes: [paymentMethod],
        operationId,
        locale,
      });

      return NextResponse.json({
        url: result.checkoutUrl,
        provider: result.provider,
        sessionId: result.sessionId,
        creditPackId,
        paymentMethod,
      });
    }

    if (!isValidPlan(plan)) {
      return NextResponse.json(
        { error: "PLAN_INVALID" },
        { status: 400 }
      );
    }

    if (!isValidInterval(interval)) {
      return NextResponse.json(
        { error: "INTERVAL_INVALID" },
        { status: 400 }
      );
    }

    const result = await provider.createCheckoutSession({
      workspaceId: context.workspaceId,
      userId: context.userId,
      plan: plan as "pro" | "premium",
      interval: interval as "month" | "quarter" | "year",
      paymentMethodTypes: [paymentMethod],
      operationId,
      locale,
    });

    return NextResponse.json({
      url: result.checkoutUrl,
      provider: result.provider,
      sessionId: result.sessionId,
      plan,
      interval,
      paymentMethod,
    });
  }

  return NextResponse.json(
    { error: "PAYMENT_METHOD_INVALID" },
    { status: 400 }
  );
}

/**
 * Wrapper para Next.js route handler con try/catch estandarizado.
 * Extrae la lógica de manejo de errores común.
 */
export async function checkoutRouteHandler(
  context: ServerContext,
  req: Request,
  locale?: string,
): Promise<NextResponse> {
  try {
    return await handleCheckoutRequest(context, req, locale);
  } catch (error) {
    console.error("Checkout error:", error);

    if (error instanceof Error && error.message === "UNAUTHENTICATED") {
      return NextResponse.json(
        { error: "UNAUTHENTICATED" },
        { status: 401 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "PAYMENT_PROVIDER_NOT_CONFIGURED"
    ) {
      return NextResponse.json(
        { error: "PAYMENT_PROVIDER_NOT_CONFIGURED" },
        { status: 503 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "APP_URL_NOT_CONFIGURED"
    ) {
      return NextResponse.json(
        { error: error.message },
        { status: 503 }
      );
    }

    if (
      error instanceof Error &&
      error.message.endsWith("_NOT_CONFIGURED")
    ) {
      return NextResponse.json(
        { error: "PAYMENT_PRICE_NOT_CONFIGURED" },
        { status: 503 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "PAYCOMET_INTEGRATION_PENDING"
    ) {
      return NextResponse.json(
        { error: "PAYCOMET_INTEGRATION_PENDING" },
        { status: 503 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "CREDIT_PACK_NOT_FOUND"
    ) {
      return NextResponse.json(
        { error: "CREDIT_PACK_NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: "CHECKOUT_FAILED" },
      { status: 500 }
    );
  }
}

/**
 * Endpoint de solo lectura para consultar el estado de un checkout.
 * Valida la pertenencia del usuario al workspace antes de devolver información.
 * Utilizado por el frontend para confirmar que el servidor ha procesado
 * el pago (concesión de créditos o activación de suscripción) antes de
 * mostrar estado de éxito al usuario.
 */
export async function handleCheckoutStatusRequest(
  context: ServerContext,
  req: Request,
): Promise<NextResponse> {
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "WORKSPACE_BILLING_PERMISSION_DENIED" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const clientWorkspaceId = searchParams.get("workspaceId");
  const paymentIntentId = searchParams.get("paymentIntentId");
  const subscriptionId = searchParams.get("subscriptionId");
  const operationId = searchParams.get("operationId");
  const productType = searchParams.get("productType") as
    | "creditPack"
    | "subscription"
    | null;

  // Usar el workspaceId del contexto de servidor (autenticado), no del cliente.
  // Si el cliente envió un workspaceId, debe coincidir con el autenticado.
  const workspaceId = context.workspaceId;
  if (clientWorkspaceId && clientWorkspaceId !== workspaceId) {
    return NextResponse.json(
      { error: "WORKSPACE_ID_MISMATCH" },
      { status: 403 }
    );
  }

  if (!paymentIntentId && !subscriptionId && !operationId) {
    return NextResponse.json(
      { error: "PAYMENT_INTENT_OR_SUBSCRIPTION_ID_OR_OPERATION_ID_REQUIRED" },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();

  // Verificar si hay una suscripción activa para este workspace
  if (subscriptionId) {
    const { data: billing, error: billingError } = await admin
      .from("workspace_billing")
      .select("subscription_status, stripe_subscription_id, plan")
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (billingError) {
      return NextResponse.json(
        { error: "CHECKOUT_STATUS_QUERY_FAILED" },
        { status: 500 }
      );
    }

    if (billing?.subscription_status === "active" && billing.stripe_subscription_id === subscriptionId) {
      return NextResponse.json({
        status: "confirmed",
        type: "subscription",
        plan: billing.plan,
        subscriptionId: billing.stripe_subscription_id,
      });
    }

    return NextResponse.json({
      status: "pending",
      type: "subscription",
    });
  }

  // Verificar si hay una compra de créditos completada para este workspace
  if (paymentIntentId) {
    const { data: purchase, error: purchaseError } = await admin
      .from("credit_purchases")
      .select("status, idempotency_key")
      .eq("provider_payment_id", paymentIntentId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (purchaseError) {
      return NextResponse.json(
        { error: "CHECKOUT_STATUS_QUERY_FAILED" },
        { status: 500 }
      );
    }

    if (purchase?.status === "completed") {
      return NextResponse.json({
        status: "confirmed",
        type: "credits",
        purchaseId: purchase.idempotency_key,
      });
    }

    return NextResponse.json({
      status: "pending",
      type: "credits",
    });
  }

  // Recuperar operación por operationId (cuando no se tiene paymentIntentId ni subscriptionId)
  if (operationId) {
    // Para suscripciones: workspace_billing no almacena operationId, por lo que
    // no es posible correlacionar de forma segura una operación de suscripción
    // únicamente por operationId sin modificar el esquema remoto. Las
    // suscripciones se recuperan mediante subscriptionId (rama anterior).
    if (productType === "subscription") {
      return NextResponse.json(
        {
          error: "OPERATION_NOT_FOUND",
          detail:
            "La recuperación de suscripciones por operationId no está soportada por el esquema actual; utilice subscriptionId.",
        },
        { status: 404 }
      );
    }

    // Para packs de créditos: relacionar de forma inequívoca operationId +
    // workspace autenticado + PaymentIntent + registro de credit_purchases.
    // El operationId se almacena en metadata de credit_purchases al crear la
    // compra pendiente (flujo de webhook), por lo que la consulta es exacta y
    // no usa búsquedas parciales ambiguas sobre idempotency_key.
    const { data: purchase, error: purchaseError } = await admin
      .from("credit_purchases")
      .select("status, idempotency_key")
      .eq("workspace_id", workspaceId)
      .filter("metadata->>operationId", "eq", operationId)
      .maybeSingle();

    if (purchaseError) {
      return NextResponse.json(
        { error: "CHECKOUT_STATUS_QUERY_FAILED" },
        { status: 500 }
      );
    }

    if (purchase?.status === "completed") {
      return NextResponse.json({
        status: "confirmed",
        type: "credits",
        purchaseId: purchase.idempotency_key,
      });
    }

    if (purchase) {
      return NextResponse.json({
        status: "pending",
        type: "credits",
      });
    }

    return NextResponse.json(
      { error: "OPERATION_NOT_FOUND" },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { error: "PAYMENT_INTENT_OR_SUBSCRIPTION_ID_OR_OPERATION_ID_REQUIRED" },
    { status: 400 }
  );
}

/**
 * Wrapper para el endpoint de estado de checkout con try/catch estandarizado.
 */
export async function checkoutStatusRouteHandler(
  context: ServerContext,
  req: Request,
): Promise<NextResponse> {
  try {
    return await handleCheckoutStatusRequest(context, req);
  } catch (error) {
    console.error("Checkout status error:", error);
    return NextResponse.json(
      { error: "CHECKOUT_STATUS_FAILED" },
      { status: 500 }
    );
  }
}
