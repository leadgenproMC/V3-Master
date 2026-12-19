// ============================================================
// Pruebas unitarias — app/api/billing/stripe/webhook (pure functions y asociación).
// No conecta a Supabase local ni remoto. No ejecuta pagos reales. Usa mocks.
// ============================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

import {
  shouldSkipStatusUpdate,
  validateSubscriptionAmount,
  validateSubscriptionPriceIds,
  getFinancialOperationId,
  isEventStale,
  validateInvoiceLineItems,
} from "../../webhook-pure.ts";

import {
  isSubscriptionActive,
  isPaymentConfirmed,
  isCreditPackSession,
  verifyWorkspaceAssociation,
} from "../../webhook-processing.service.ts";

import { validateCreditPack } from "@/core/billing/services/credit-pack-validation";
import { CREDIT_PACKS } from "@/core/billing/services/credit-pack.catalog";

import { createSupabaseAdmin } from "@/lib/supabase/admin";

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: vi.fn(),
}));

vi.mock("@/core/repositories/billing.repository", () => ({
  claimStripeWebhookEvent: vi.fn(),
  completeStripeWebhookEvent: vi.fn(),
  failStripeWebhookEvent: vi.fn(),
  updateStripeWorkspaceBillingAdmin: vi.fn(),
  createStripeCreditPurchasePending: vi.fn(),
  completeStripeCreditPurchase: vi.fn(),
}));

import Stripe from "stripe";

const mockedCreateSupabaseAdmin = vi.mocked(createSupabaseAdmin);
import {
  claimStripeWebhookEvent,
  completeStripeWebhookEvent,
  failStripeWebhookEvent,
} from "@/core/repositories/billing.repository";

const mockedClaim = vi.mocked(claimStripeWebhookEvent);
const mockedComplete = vi.mocked(completeStripeWebhookEvent);
const mockedFail = vi.mocked(failStripeWebhookEvent);

function chainable(result: { data: any; error: any }) {
  const chain: any = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

function mockWorkspaceBilling(result: { data: any; error: any }) {
  mockedCreateSupabaseAdmin.mockReturnValue({
    from: vi.fn(() => chainable(result)),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedClaim.mockResolvedValue({
    claimed: true,
    attempt_count: 1,
    status: "processing",
    retry: false,
  });
  mockedComplete.mockResolvedValue(true);
  mockedFail.mockResolvedValue(true);
});

// ============================================================
// R-15: shouldSkipStatusUpdate
// ============================================================

describe("shouldSkipStatusUpdate — protección contra eventos fuera de orden", () => {
  it("no bloquea active → past_due", () => {
    expect(shouldSkipStatusUpdate("active", "past_due")).toBe(false);
  });

  it("no bloquea past_due → active (recuperación)", () => {
    expect(shouldSkipStatusUpdate("past_due", "active")).toBe(false);
  });

  it("bloquea reactivar canceled → active", () => {
    expect(shouldSkipStatusUpdate("canceled", "active")).toBe(true);
  });

  it("bloquea reactivar canceled → past_due", () => {
    expect(shouldSkipStatusUpdate("canceled", "past_due")).toBe(true);
  });

  it("no bloquea estado inicial null", () => {
    expect(shouldSkipStatusUpdate(null, "active")).toBe(false);
  });
});

// ============================================================
// R-2: validateSubscriptionAmount
// ============================================================

describe("validateSubscriptionAmount — validación de importe y moneda", () => {
  beforeEach(() => {
    process.env.STRIPE_PRICE_PRO_MONTH = "price_pro_month_test";
    process.env.STRIPE_PRICE_PRO_QUARTER = "price_pro_quarter_test";
    process.env.STRIPE_PRICE_PRO_YEAR = "price_pro_year_test";
    process.env.STRIPE_PRICE_PREMIUM_MONTH = "price_premium_month_test";
    process.env.STRIPE_PRICE_PREMIUM_QUARTER = "price_premium_quarter_test";
    process.env.STRIPE_PRICE_PREMIUM_YEAR = "price_premium_year_test";
  });

  afterEach(() => {
    delete process.env.STRIPE_PRICE_PRO_MONTH;
    delete process.env.STRIPE_PRICE_PRO_QUARTER;
    delete process.env.STRIPE_PRICE_PRO_YEAR;
    delete process.env.STRIPE_PRICE_PREMIUM_MONTH;
    delete process.env.STRIPE_PRICE_PREMIUM_QUARTER;
    delete process.env.STRIPE_PRICE_PREMIUM_YEAR;
  });

  it("rechaza stripePriceId undefined", () => {
    const result = validateSubscriptionAmount(undefined, 32972, "EUR");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("MISSING_PRICE_ID");
  });

  it("acepta PRO mensual: 32972 céntimos", () => {
    const result = validateSubscriptionAmount("price_pro_month_test", 32972, "EUR");
    expect(result.valid).toBe(true);
    expect(result.priceIdKey).toBe("pro-month");
  });

  it("rechaza PRO mensual: 32973 céntimos (importe antiguo)", () => {
    const result = validateSubscriptionAmount("price_pro_month_test", 32973, "EUR");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("AMOUNT_MISMATCH");
  });

  it("acepta PRO trimestral: 89024 céntimos", () => {
    const result = validateSubscriptionAmount("price_pro_quarter_test", 89024, "EUR");
    expect(result.valid).toBe(true);
    expect(result.priceIdKey).toBe("pro-quarter");
  });

  it("rechaza PRO trimestral: 98919 céntimos (importe antiguo)", () => {
    const result = validateSubscriptionAmount("price_pro_quarter_test", 98919, "EUR");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("AMOUNT_MISMATCH");
  });

  it("acepta PRO anual: 395676 céntimos", () => {
    const result = validateSubscriptionAmount("price_pro_year_test", 395676, "EUR");
    expect(result.valid).toBe(true);
    expect(result.priceIdKey).toBe("pro-year");
  });

  it("acepta PREMIUM mensual: 44997 céntimos", () => {
    const result = validateSubscriptionAmount("price_premium_month_test", 44997, "EUR");
    expect(result.valid).toBe(true);
    expect(result.priceIdKey).toBe("premium-month");
  });

  it("acepta PREMIUM trimestral: 121492 céntimos", () => {
    const result = validateSubscriptionAmount("price_premium_quarter_test", 121492, "EUR");
    expect(result.valid).toBe(true);
    expect(result.priceIdKey).toBe("premium-quarter");
  });

  it("rechaza PREMIUM trimestral: 134991 céntimos (importe antiguo)", () => {
    const result = validateSubscriptionAmount("price_premium_quarter_test", 134991, "EUR");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("AMOUNT_MISMATCH");
  });

  it("acepta PREMIUM anual: 539964 céntimos", () => {
    const result = validateSubscriptionAmount("price_premium_year_test", 539964, "EUR");
    expect(result.valid).toBe(true);
    expect(result.priceIdKey).toBe("premium-year");
  });

  it("rechaza importe incorrecto para Price ID autorizado", () => {
    const result = validateSubscriptionAmount("price_pro_month_test", 99999, "EUR");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("AMOUNT_MISMATCH");
  });

  it("rechaza Price ID no configurado", () => {
    const result = validateSubscriptionAmount("price_desconocido_999", 32972, "EUR");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("UNAUTHORIZED_PRICE_ID");
  });
});

// ============================================================
// R-16: validateCreditPack
// ============================================================

describe("validateCreditPack — validación contra catálogo interno", () => {
  it("acepta pack-50 con amount y moneda correctos", () => {
    const result = validateCreditPack("pack-50", 4999, "EUR");
    expect(result.valid).toBe(true);
    expect(result.credits).toBe(50);
  });

  it("acepta pack-100 con amount y moneda correctos", () => {
    const result = validateCreditPack("pack-100", 8999, "EUR");
    expect(result.valid).toBe(true);
    expect(result.credits).toBe(100);
  });

  it("acepta pack-250 con amount y moneda correctos", () => {
    const result = validateCreditPack("pack-250", 19999, "EUR");
    expect(result.valid).toBe(true);
    expect(result.credits).toBe(250);
  });

  it("rechaza amount modificado (manipulación de metadata)", () => {
    const result = validateCreditPack("pack-50", 9999, "EUR");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("AMOUNT_MISMATCH");
  });

  it("rechaza moneda incorrecta", () => {
    const result = validateCreditPack("pack-50", 4999, "USD");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("CURRENCY_MISMATCH");
  });

  it("rechaza pack inexistente", () => {
    const result = validateCreditPack("pack-999", 4999, "EUR");
    expect(result.valid).toBe(false);
    expect(result.error).toBe("CREDIT_PACK_NOT_FOUND");
  });
});

// ============================================================
// R-16: getFinancialOperationId
// ============================================================

describe("getFinancialOperationId — identificador financiero estable", () => {
  it("devuelve payment_intent para checkout sessions", () => {
    const session = { payment_intent: "pi_1234567890" } as any;
    expect(getFinancialOperationId("checkout.session.completed", session)).toBe("pi_1234567890");
  });

  it("devuelve null cuando no hay payment_intent en checkout", () => {
    expect(getFinancialOperationId("checkout.session.completed", {} as any)).toBe(null);
  });

  it("idempotencia: mismo ID para la misma operación", () => {
    const session = { payment_intent: "pi_test_12345" } as any;
    expect(
      getFinancialOperationId("checkout.session.completed", session),
    ).toBe(
      getFinancialOperationId("checkout.session.async_payment_succeeded", session),
    );
  });
});

// ============================================================
// R-15: isEventStale
// ============================================================

describe("isEventStale — detección de eventos obsoletos", () => {
  const recordUpdatedAt = "2026-01-15T10:00:00Z";
  const recordTime = new Date(recordUpdatedAt).getTime();

  it("evento más reciente que el registro no es obsoleto", () => {
    const eventCreated = Math.floor((recordTime + 60000) / 1000);
    expect(isEventStale(eventCreated, recordUpdatedAt)).toBe(false);
  });

  it("evento anterior al registro es obsoleto", () => {
    const eventCreated = Math.floor((recordTime - 60000) / 1000);
    expect(isEventStale(eventCreated, recordUpdatedAt)).toBe(true);
  });

  it("eventCreated undefined no es obsoleto", () => {
    expect(isEventStale(undefined, recordUpdatedAt)).toBe(false);
  });
});

// ============================================================
// Type guards
// ============================================================

describe("type guards del webhook", () => {
  it("isPaymentConfirmed requiere status complete y payment_status paid", () => {
    expect(
      isPaymentConfirmed({ status: "complete", payment_status: "paid" } as any),
    ).toBe(true);
    expect(
      isPaymentConfirmed({ status: "complete", payment_status: "unpaid" } as any),
    ).toBe(false);
  });

  it("isCreditPackSession requiere mode payment y metadata.creditPackId", () => {
    expect(
      isCreditPackSession({
        mode: "payment",
        metadata: { creditPackId: "pack-50" },
      } as any),
    ).toBe(true);
    expect(
      isCreditPackSession({ mode: "subscription", metadata: {} } as any),
    ).toBe(false);
  });

  it("isSubscriptionActive requiere objeto con status active", () => {
    expect(isSubscriptionActive({ status: "active" } as any)).toBe(true);
    expect(isSubscriptionActive({ status: "past_due" } as any)).toBe(false);
    expect(isSubscriptionActive(null)).toBe(false);
    expect(isSubscriptionActive(undefined)).toBe(false);
  });
});

// ============================================================
// R-11/R-12: verifyWorkspaceAssociation (con Supabase mockeado)
// ============================================================

describe("verifyWorkspaceAssociation — asociación Customer-Workspace", () => {
  it("asociationVerified false cuando stripe_customer_id es NULL (checkout inicial)", async () => {
    mockWorkspaceBilling({
      data: {
        workspace_id: "ws-1",
        stripe_customer_id: null,
        stripe_subscription_id: null,
        subscription_status: null,
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    });

    const result = await verifyWorkspaceAssociation({
      workspaceId: "ws-1",
      customerId: null,
      subscriptionId: null,
    });

    expect(result.associationVerified).toBe(false);
    expect(result.stripeCustomerId).toBe(null);
  });

  it("asociationVerified true cuando customerId coincide con stripe_customer_id", async () => {
    mockWorkspaceBilling({
      data: {
        workspace_id: "ws-1",
        stripe_customer_id: "cus_123",
        stripe_subscription_id: null,
        subscription_status: null,
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    });

    const result = await verifyWorkspaceAssociation({
      workspaceId: "ws-1",
      customerId: "cus_123",
      subscriptionId: null,
    });

    expect(result.associationVerified).toBe(true);
    expect(result.stripeCustomerId).toBe("cus_123");
  });

  it("rechaza WORKSPACE_WORKSPACE_MISMATCH cuando customer resuelve otro workspace", async () => {
    mockWorkspaceBilling({
      data: {
        workspace_id: "ws-otro",
        stripe_customer_id: "cus_123",
        stripe_subscription_id: null,
        subscription_status: null,
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    });

    await expect(
      verifyWorkspaceAssociation({
        workspaceId: "ws-1",
        customerId: "cus_123",
        subscriptionId: null,
      }),
    ).rejects.toThrow("WORKSPACE_WORKSPACE_MISMATCH");
  });

  it("rechaza WORKSPACE_CUSTOMER_MISMATCH cuando customer del evento no coincide con DB", async () => {
    mockWorkspaceBilling({
      data: {
        workspace_id: "ws-1",
        stripe_customer_id: "cus_db",
        stripe_subscription_id: null,
        subscription_status: null,
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    });

    await expect(
      verifyWorkspaceAssociation({
        workspaceId: "ws-1",
        customerId: "cus_evento",
        subscriptionId: null,
      }),
    ).rejects.toThrow("WORKSPACE_CUSTOMER_MISMATCH");
  });

  it("rechaza WORKSPACE_SUBSCRIPTION_MISMATCH cuando subscription no coincide", async () => {
    mockWorkspaceBilling({
      data: {
        workspace_id: "ws-1",
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_db",
        subscription_status: "active",
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    });

    await expect(
      verifyWorkspaceAssociation({
        workspaceId: "ws-1",
        customerId: "cus_123",
        subscriptionId: "sub_evento",
      }),
    ).rejects.toThrow("WORKSPACE_SUBSCRIPTION_MISMATCH");
  });

  it("lanzar WORKSPACE_BILLING_NOT_FOUND cuando no hay registro", async () => {
    mockWorkspaceBilling({ data: null, error: null });

    await expect(
      verifyWorkspaceAssociation({
        workspaceId: "ws-1",
        customerId: null,
        subscriptionId: null,
      }),
    ).rejects.toThrow("WORKSPACE_BILLING_NOT_FOUND");
  });
});

// ============================================================
// R-24: ausencia de cambios en precios, packs y Bizum
// ============================================================

describe("precios, packs y Bizum intactos", () => {
  it("catálogo de packs mantiene precios y cantidades autorizados", () => {
    expect(CREDIT_PACKS["pack-50"]).toMatchObject({
      name: "Starter Credits",
      credits: 50,
      price: 49.99,
      currency: "EUR",
    });
    expect(CREDIT_PACKS["pack-100"]).toMatchObject({
      name: "Business Credits",
      credits: 100,
      price: 89.99,
      currency: "EUR",
    });
    expect(CREDIT_PACKS["pack-250"]).toMatchObject({
      name: "Enterprise Credits",
      credits: 250,
      price: 199.99,
      currency: "EUR",
    });
    expect(Object.keys(CREDIT_PACKS).length).toBe(3);
  });
});
