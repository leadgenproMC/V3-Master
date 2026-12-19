// ============================================================
// Pruebas unitarias — app/api/stripe/webhook/route.ts (legacy)
// Pruebas de nivel ruta para eventos de Stripe: checkout, invoice,
// suscripciones, idempotencia, validación de firmas, asociación
// de workspace y cancelaciones.
// No conecta a Supabase local ni remoto. No ejecuta pagos reales.
// ============================================================

import { describe, it, expect, vi, beforeEach } from "vitest";
import Stripe from "stripe";

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: vi.fn(),
}));

vi.mock("@/core/repositories/billing.repository", () => ({
  claimStripeWebhookEvent: vi.fn(),
  completeStripeWebhookEvent: vi.fn(),
  failStripeWebhookEvent: vi.fn(),
  updateStripeWorkspaceBillingAdmin: vi.fn(),
}));

vi.mock("@/core/billing/services/billing-sync.service", () => ({
  syncWorkspaceBilling: vi.fn(),
}));

vi.mock("@/core/rbac/services/rbac-sync.service", () => ({
  refreshWorkspacePermissions: vi.fn(),
}));

vi.mock("@/core/billing/stripe/stripe.client", () => ({
  getStripeClient: vi.fn(),
}));

vi.mock("@/core/billing/stripe/stripe.plans", () => ({
  getStripePriceIds: vi.fn(),
  SUBSCRIPTION_PRICE_CATALOG: {
    "pro-month": { amountCents: 32972, currency: "EUR" },
    "premium-month": { amountCents: 44997, currency: "EUR" },
  },
}));

vi.mock(
  "@/app/api/billing/stripe/webhook-pure",
  () => ({
    validateSubscriptionAmount: vi.fn(),
    isEventStale: vi.fn(),
    shouldSkipStatusUpdate: vi.fn(),
    safeGetCustomerId: vi.fn(),
    safeGetSubscriptionId: vi.fn(),
  })
);

vi.mock(
  "@/app/api/billing/stripe/webhook-processing.service",
  () => ({
    isCheckoutSession: vi.fn(),
    isInvoiceObject: vi.fn(),
    isSubscriptionObject: vi.fn(),
    isSubscriptionActive: vi.fn(),
    isPaymentConfirmed: vi.fn(),
    verifyWorkspaceAssociation: vi.fn(),
  })
);

import { POST } from "../route.ts";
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
  isSubscriptionObject,
  isSubscriptionActive,
  isPaymentConfirmed,
  verifyWorkspaceAssociation,
} from "@/app/api/billing/stripe/webhook-processing.service";

const mockedCreateSupabaseAdmin = vi.mocked(createSupabaseAdmin);
const mockedGetStripeClient = vi.mocked(getStripeClient);
const mockedClaim = vi.mocked(claimStripeWebhookEvent);
const mockedComplete = vi.mocked(completeStripeWebhookEvent);
const mockedFail = vi.mocked(failStripeWebhookEvent);
const mockedUpdateBilling = vi.mocked(updateStripeWorkspaceBillingAdmin);
const mockedSyncBilling = vi.mocked(syncWorkspaceBilling);
const mockedRefreshPermissions = vi.mocked(refreshWorkspacePermissions);
const mockedValidateAmount = vi.mocked(validateSubscriptionAmount);
const mockedIsEventStale = vi.mocked(isEventStale);
const mockedShouldSkipStatus = vi.mocked(shouldSkipStatusUpdate);
const mockedSafeCustomerId = vi.mocked(safeGetCustomerId);
const mockedSafeSubscriptionId = vi.mocked(safeGetSubscriptionId);
const mockedIsCheckout = vi.mocked(isCheckoutSession);
const mockedIsInvoice = vi.mocked(isInvoiceObject);
const mockedIsSubscription = vi.mocked(isSubscriptionObject);
const mockedIsSubscriptionActive = vi.mocked(isSubscriptionActive);
const mockedIsPaymentConfirmed = vi.mocked(isPaymentConfirmed);
const mockedVerifyWorkspaceAssociation = vi.mocked(verifyWorkspaceAssociation);

function makeStripeWebhookRequest(event: unknown): Request {
  return new Request("https://example.com/webhook", {
    method: "POST",
    body: JSON.stringify(event),
    headers: {
      "stripe-signature": "test_signature",
      "content-type": "application/json",
    },
  });
}

function makeValidEvent(
  type: string,
  object: unknown,
  overrides: Record<string, unknown> = {}
): unknown {
  return {
    id: "evt_test",
    type,
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    data: {
      object,
    },
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  process.env.STRIPE_WEBHOOK_SECRET = "test_secret";

  mockedClaim.mockResolvedValue({
    claimed: true,
    attempt_count: 1,
    status: "processing",
    retry: false,
  });
  mockedComplete.mockResolvedValue(true);
  mockedFail.mockResolvedValue(true);
  mockedUpdateBilling.mockResolvedValue(undefined);
  mockedSyncBilling.mockResolvedValue({ workspaceId: "ws-1", plan: "pro" });
  mockedRefreshPermissions.mockResolvedValue({
    workspaceId: "ws-1",
    plan: "pro",
    features: [],
  });

  mockedGetStripeClient.mockReturnValue({
    webhooks: {
      constructEvent: vi.fn().mockImplementation((body, sig, _secret) => {
        if (sig !== "test_signature") {
          throw new Error("Invalid signature");
        }
        return makeValidEvent("checkout.session.completed", {
          id: "cs_test",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          status: "complete",
          payment_status: "paid",
          amount_total: 32972,
          currency: "eur",
          customer: "cus_1",
          subscription: "sub_1",
          leads: [],
        });
      }),
    },
  } as unknown as Stripe);

  mockedVerifyWorkspaceAssociation.mockResolvedValue({
    stripeCustomerId: "cus_1",
    stripeSubscriptionId: "sub_1",
    currentStatus: null,
    updatedAt: null,
    associationVerified: true,
  });

  mockedValidateAmount.mockReturnValue({
    valid: true,
    priceIdKey: "pro-month",
  });

  mockedIsEventStale.mockReturnValue(false);
  mockedShouldSkipStatus.mockReturnValue(false);

  mockedSafeCustomerId.mockReturnValue("cus_1");
  mockedSafeSubscriptionId.mockReturnValue("sub_1");

  mockedIsCheckout.mockReturnValue(true);
  mockedIsInvoice.mockReturnValue(true);
  mockedIsSubscription.mockReturnValue(false);
  mockedIsSubscriptionActive.mockReturnValue(true);
  mockedIsPaymentConfirmed.mockReturnValue(true);

  mockedCreateSupabaseAdmin.mockReturnValue({
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          workspace_id: "ws-1",
          stripe_customer_id: "cus_1",
          stripe_subscription_id: "sub_1",
          subscription_status: null,
          updated_at: "2026-01-01T00:00:00Z",
        },
        error: null,
      }),
      update: vi.fn().mockReturnThis(),
    })),
  });
});

describe("webhook legacy — firma y autenticación", () => {
  it("rechaza request sin stripe-signature → 400", async () => {
    const req = new Request("https://example.com/webhook", {
      method: "POST",
      body: JSON.stringify({}),
      headers: { "content-type": "application/json" },
    });
    const res = await POST(req as Request);
    expect(res.status).toBe(400);
  });

  it("rechaza sin STRIPE_WEBHOOK_SECRET → 503", async () => {
    const originalSecret = process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const req = makeStripeWebhookRequest({
      id: "evt_1",
      type: "checkout.session.completed",
      data: { object: {} },
    });
    const res = await POST(req as Request);

    expect(res.status).toBe(503);
    process.env.STRIPE_WEBHOOK_SECRET = originalSecret;
  });

  it("rechaza firma inválida → 400", async () => {
    const req = makeStripeWebhookRequest({
      id: "evt_invalid_sig",
      type: "checkout.session.completed",
      data: { object: {} },
    });
    // Override signature header
    (req as Request).headers.set("stripe-signature", "bad_signature");

    const res = await POST(req as Request);
    expect(res.status).toBe(400);
  });

  it("acepta firma válida → procesa evento", async () => {
    const event = makeValidEvent("checkout.session.completed", {
      id: "cs_valid_sig",
      metadata: { workspaceId: "ws-1", userId: "u-1", plan: "pro" },
      status: "complete",
      payment_status: "paid",
      amount_total: 32972,
      currency: "eur",
      customer: "cus_1",
      subscription: "sub_1",
      line_items: { data: [{ price: { id: "price_pro_month" } }] },
    });
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
  });

  it("acepta evento desconocido → 200", async () => {
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue({
          id: "evt_unknown",
          type: "unknown.event",
          data: { object: {} },
        } as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest({
      id: "evt_unknown",
      type: "unknown.event",
      data: { object: {} },
    });
    const res = await POST(req as Request);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ignored).toBe(true);
  });
});

describe("webhook legacy — checkout.session.completed", () => {
  const checkoutEvent = () =>
    makeValidEvent("checkout.session.completed", {
      id: "cs_test",
      metadata: { workspaceId: "ws-1", userId: "u-1", plan: "pro" },
      status: "complete",
      payment_status: "paid",
      amount_total: 32972,
      currency: "eur",
      customer: "cus_1",
      subscription: "sub_1",
      line_items: { data: [{ price: { id: "price_pro_month" } }] },
    });

  it("procesa checkout completado válido → 200", async () => {
    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(mockedClaim).toHaveBeenCalled();
    expect(mockedComplete).toHaveBeenCalled();
  });

  it("rechaza checkout sin payment confirmado → 200 (skip)", async () => {
    mockedIsPaymentConfirmed.mockReturnValue(false);

    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.skipped).toBe(true);
  });

  it("rechaza evento duplicado → 200 sin duplicación", async () => {
    mockedClaim.mockResolvedValue({
      claimed: false,
      attempt_count: 2,
      status: "completed",
      retry: false,
    });

    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.duplicate).toBe(true);
    expect(mockedComplete).not.toHaveBeenCalled();
    expect(mockedSyncBilling).not.toHaveBeenCalled();
  });

  it("rechaza workspace no verificado → 403", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: false,
    });

    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(403);
    expect(mockedComplete).not.toHaveBeenCalled();
  });

  it("rechaza precio inválido → 400", async () => {
    mockedValidateAmount.mockReturnValue({
      valid: false,
      error: "UNAUTHORIZED_PRICE_ID",
    });

    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(400);
    expect(mockedFail).toHaveBeenCalled();
  });

  it("rechaza plan faltante → 400", async () => {
    const event = checkoutEvent();
    // Remove plan from metadata
    delete ((event as Stripe.Event).data.object as { metadata?: { plan?: string } }).metadata?.plan;
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(400);
  });

  it("evento antiguo no sobrescribe estado → 200 skip", async () => {
    mockedIsEventStale.mockReturnValue(true);

    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.skipped).toBe(true);
  });

  it("cancelación prevista no anula renovación posterior", async () => {
    // Estado previo: cancelado
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: "sub_1",
      currentStatus: "canceled",
      updatedAt: "2026-01-01T00:00:00Z",
      associationVerified: true,
    });

    // Evento de renovación válido (active)
    mockedIsSubscriptionActive.mockReturnValue(true);
    mockedShouldSkipStatus.mockReturnValue(false);

    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(200);
    // Debería permitir actualizar a active desde cancelado
    expect(mockedUpdateBilling).toHaveBeenCalledWith(
      "ws-1",
      expect.objectContaining({ plan: "pro", subscriptionStatus: "active" })
    );
  });

  it("dos llamadas con mismo eventId → solo una ejecución (idempotencia)", async () => {
    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    // Primera llamada: claim exitoso
    mockedClaim.mockResolvedValueOnce({
      claimed: true,
      attempt_count: 1,
      status: "processing",
      retry: false,
    });
    mockedComplete.mockResolvedValueOnce(true);

    // Segunda llamada: claim ya fue procesado (duplicado)
    mockedClaim.mockResolvedValueOnce({
      claimed: false,
      attempt_count: 1,
      status: "completed",
      retry: false,
    });

    const req1 = makeStripeWebhookRequest(event);
    const res1 = await POST(req1 as Request);
    const body1 = await res1.json();

    const req2 = makeStripeWebhookRequest(event);
    const res2 = await POST(req2 as Request);
    const body2 = await res2.json();

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(body1.duplicate).toBeUndefined();
    expect(body2.duplicate).toBe(true);
    // Solo la primera llamada debe completar
    expect(mockedComplete).toHaveBeenCalledTimes(1);
  });

  it("error en sincronización de billing → 500", async () => {
    mockedSyncBilling.mockRejectedValue(new Error("DB_ERROR"));

    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("PROCESSING_FAILED");
    // El evento debe marcarse como fallido para permitir reintento
    expect(mockedFail).toHaveBeenCalled();
  });

  it("error en actualización RBAC → 500", async () => {
    mockedRefreshPermissions.mockRejectedValue(new Error("RBAC_ERROR"));

    const event = checkoutEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("PROCESSING_FAILED");
    expect(mockedFail).toHaveBeenCalled();
  });
});

describe("webhook legacy — checkout.session.async_payment_failed", () => {
  const failedEvent = () =>
    makeValidEvent("checkout.session.async_payment_failed", {
      id: "cs_fail",
      metadata: { workspaceId: "ws-1", userId: "u-1" },
      status: "open",
      payment_status: "unpaid",
      customer: "cus_1",
      subscription: null,
    });

  it("marca payment_failed y retorna 200", async () => {
    const event = failedEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.failed).toBe(true);
    expect(mockedUpdateBilling).toHaveBeenCalledWith(
      "ws-1",
      expect.objectContaining({ subscriptionStatus: "payment_failed" })
    );
  });
});

describe("webhook legacy — invoice.payment_succeeded", () => {
  const invoiceEvent = () =>
    makeValidEvent("invoice.payment_succeeded", {
      id: "inv_1",
      customer: "cus_1",
      subscription: "sub_1",
      status: "paid",
      amount_paid: 32972,
      currency: "eur",
      metadata: { userId: "u-1" },
    });

  it("procesa invoice pagada → 200", async () => {
    const event = invoiceEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(200);
    expect(mockedUpdateBilling).toHaveBeenCalledWith(
      "ws-1",
      expect.objectContaining({ subscriptionStatus: "active" })
    );
  });

  it("rechaza invoice sin suscripción → 400", async () => {
    const event = makeValidEvent("invoice.payment_succeeded", {
      id: "inv_no_sub",
      customer: "cus_1",
      subscription: null,
    });
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(400);
  });
});

describe("webhook legacy — invoice.payment_failed", () => {
  const invoiceFailedEvent = () =>
    makeValidEvent("invoice.payment_failed", {
      id: "inv_fail",
      customer: "cus_1",
      subscription: "sub_1",
      status: "open",
      amount_paid: 0,
      currency: "eur",
    });

  it("marca past_due y retorna 200", async () => {
    const event = invoiceFailedEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(200);
    expect(mockedUpdateBilling).toHaveBeenCalledWith(
      "ws-1",
      expect.objectContaining({ subscriptionStatus: "past_due" })
    );
  });
});

describe("webhook legacy — customer.subscription", () => {
  const subEvent = (type: string) =>
    makeValidEvent(type, {
      id: "sub_1",
      customer: "cus_1",
      status: "active",
      items: { data: [{ price: { id: "price_pro_month" } }] },
    });

  it("procesa suscripción creada → 200", async () => {
    const event = subEvent("customer.subscription.created");
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(200);
    expect(mockedComplete).toHaveBeenCalledWith("evt_test", 1);
  });

  it("procesa suscripción cancelada → 200", async () => {
    const event = makeValidEvent("customer.subscription.deleted", {
      id: "sub_del",
      customer: "cus_1",
      status: "canceled",
      items: { data: [{ price: { id: "price_pro_month" } }] },
    });
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(200);
  });

  it("rechaza suscripción sin customer → 400", async () => {
    const event = makeValidEvent("customer.subscription.created", {
      id: "sub_no_cust",
      customer: null,
      status: "active",
      items: { data: [{ price: { id: "price_pro_month" } }] },
    });
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(400);
  });

  it("rechaza workspace de suscripción no encontrado → 500", async () => {
    mockedCreateSupabaseAdmin.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      })),
    } as unknown as Stripe);

    const event = subEvent("customer.subscription.created");
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
  });
});

describe("webhook legacy — errores de procesamiento", () => {
  it("reintenta recuperable tras error de procesamiento → 500", async () => {
    mockedClaim.mockRejectedValue(new Error("DB_ERROR"));

    const event = makeValidEvent("checkout.session.completed", {
      id: "cs_error",
      metadata: { workspaceId: "ws-1", userId: "u-1" },
      status: "complete",
      payment_status: "paid",
      amount_total: 32972,
      currency: "eur",
      customer: "cus_1",
      subscription: "sub_1",
    });
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
  });

  it("no expone detalles internos de error", async () => {
    mockedClaim.mockRejectedValue(new Error("Sensitive DB info"));

    const event = makeValidEvent("checkout.session.completed", {
      id: "cs_no_leak",
      metadata: { workspaceId: "ws-1", userId: "u-1" },
      status: "complete",
      payment_status: "paid",
      amount_total: 32972,
      currency: "eur",
      customer: "cus_1",
      subscription: "sub_1",
    });
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
        constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
      },
    } as unknown as Stripe);

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error).not.toContain("Sensitive");
    expect(body.error).toBe("PROCESSING_FAILED");
  });
});
