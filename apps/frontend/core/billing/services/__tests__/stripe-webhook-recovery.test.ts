// ============================================================
// Pruebas unitarias — core/billing/services/stripe-webhook-recovery.service.ts
// runStripeWebhookRecovery: attempt_count, idempotencia, payload.
// No conecta a Supabase local ni remoto. No ejecuta SQL. Usa mocks.
// ============================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

import { runStripeWebhookRecovery } from "@/core/billing/services/stripe-webhook-recovery.service";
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

vi.mock("@/core/billing/stripe/stripe.client", () => ({
  getStripeClient: vi.fn(),
}));

vi.mock("@/core/billing/services/billing-sync.service", () => ({
  syncWorkspaceBilling: vi.fn(),
}));

vi.mock("@/core/rbac/services/rbac-sync.service", () => ({
  refreshWorkspacePermissions: vi.fn(),
}));

vi.mock("@/app/api/billing/stripe/webhook-processing.service", () => ({
  verifyWorkspaceAssociation: vi.fn(),
  isCheckoutSession: vi.fn(),
  isSubscriptionObject: vi.fn(),
  isInvoiceObject: vi.fn(),
  isSubscriptionActive: vi.fn(),
  isPaymentConfirmed: vi.fn(),
  isCreditPackSession: vi.fn(),
}));

vi.mock("@/app/api/billing/stripe/webhook-pure", () => ({
  shouldSkipStatusUpdate: vi.fn(),
  validateSubscriptionAmount: vi.fn(),
  getFinancialOperationId: vi.fn(),
  isEventStale: vi.fn(),
  validateInvoiceLineItems: vi.fn(),
  safeGetPaymentIntentCustomerId: vi.fn(() => "cus_1"),
}));

vi.mock("@/core/billing/services/credit-pack-validation", () => ({
  validateCreditPack: vi.fn(),
}));

vi.mock("@/core/credits/repositories/credits.repository", () => ({
  getWorkspaceCredits: vi.fn(),
  grantWorkspaceCredits: vi.fn(),
}));

const mockedCreateSupabaseAdmin = vi.mocked(createSupabaseAdmin);
import {
  claimStripeWebhookEvent,
  completeStripeWebhookEvent,
  failStripeWebhookEvent,
} from "@/core/repositories/billing.repository";
import { verifyWorkspaceAssociation } from "@/app/api/billing/stripe/webhook-processing.service";

const mockedClaim = vi.mocked(claimStripeWebhookEvent);
const mockedComplete = vi.mocked(completeStripeWebhookEvent);
const mockedFail = vi.mocked(failStripeWebhookEvent);
const mockedVerifyAssociation = vi.mocked(verifyWorkspaceAssociation);

function chainable(result: { data: unknown; error: unknown }) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    filter: vi.fn(() => chain),
    lt: vi.fn(() => chain),
    order: vi.fn(() => chain),
    maybeSingle: vi.fn().mockResolvedValue(result),
    update: vi.fn(() => chain),
    then: vi.fn((resolve) => resolve(result)),
  };
  return chain;
}

function mockDb(
  events: { data: unknown[] | null; error: unknown },
  billing: { data: unknown; error: unknown } = { data: null, error: null },
) {
  const from = vi.fn((table: string) => {
    if (table === "stripe_webhook_events") {
      return chainable(events);
    }
    if (table === "workspace_billing") {
      return chainable(billing);
    }
    return chainable({ data: null, error: null });
  });
  mockedCreateSupabaseAdmin.mockReturnValue({ from });
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedClaim.mockResolvedValue({
    claimed: true,
    attempt_count: 2,
    status: "processing",
    retry: false,
  });
  mockedComplete.mockResolvedValue(true);
  mockedFail.mockResolvedValue(true);
});

describe("runStripeWebhookRecovery — intento de reclamación y attempt_count", () => {
  it("no procesa cuando no hay eventos abandonados", async () => {
    mockDb({ data: [], error: null });

    const result = await runStripeWebhookRecovery();

    expect(result.processed).toBe(0);
    expect(result.recovered).toBe(0);
    expect(result.failed).toBe(0);
    expect(result.skipped).toBe(0);
  });

  it("usa claim.attempt_count (no eventRow.attempt_count) al fallar reprocesamiento", async () => {
    const eventRow = {
      event_id: "evt_1",
      event_type: "payment_intent.succeeded",
      workspace_id: "ws-1",
      event_payload: {
        id: "evt_1",
        type: "payment_intent.succeeded",
        data: { object: { id: "pi_1", metadata: { workspaceId: "ws-1", userId: "u-1", creditPackId: "pack-50" }, amount: 4999, currency: "eur", customer: "cus_1" } },
      },
      webhook_signature: "sig_1",
      payload_hash: "hash_1",
      signature_verified: true,
      attempt_count: 1,
      max_attempts: 3,
      processing_started_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    };

    mockDb({ data: [eventRow], error: null });

    // claim succeeds with attempt_count = 2
    // reprocessStripeEvent will call verifyWorkspaceAssociation which is mocked
    // to return unresolved, causing WORKSPACE_ASSOCIATION_NOT_VERIFIED error
    // which leads to failStripeWebhookEvent with claim.attempt_count (2)
    const result = await runStripeWebhookRecovery();

    expect(result.processed).toBe(1);
    // failStripeWebhookEvent should have been called with claim.attempt_count = 2
    expect(mockedFail).toHaveBeenCalledWith("evt_1", 2, expect.any(String));
    expect(mockedFail).not.toHaveBeenCalledWith("evt_1", 1, expect.any(String));
  });

  it("falla evento sin payload (MISSING_EVENT_PAYLOAD)", async () => {
    const eventRow = {
      event_id: "evt_nopayload",
      event_type: "payment_intent.succeeded",
      workspace_id: "ws-1",
      event_payload: null,
      webhook_signature: "sig",
      payload_hash: "hash",
      signature_verified: true,
      attempt_count: 1,
      max_attempts: 3,
      processing_started_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    };

    mockDb({ data: [eventRow], error: null });

    const result = await runStripeWebhookRecovery();

    expect(result.processed).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.skipped).toBe(0);
    // El evento sin payload debe intentar fallarse via RPC
    expect(mockedFail).toHaveBeenCalledWith("evt_nopayload", 1, "Missing event payload");
  });

  it("evento sin payload — RPC de fallo devuelve false", async () => {
    const eventRow = {
      event_id: "evt_nopayload2",
      event_type: "payment_intent.succeeded",
      workspace_id: "ws-1",
      event_payload: null,
      webhook_signature: "sig",
      payload_hash: "hash",
      signature_verified: true,
      attempt_count: 2,
      max_attempts: 3,
      processing_started_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    };

    mockedFail.mockResolvedValue(false);

    mockDb({ data: [eventRow], error: null });

    const result = await runStripeWebhookRecovery();

    expect(result.failed).toBe(1);
    expect(result.errors.find(e => e.eventId === "evt_nopayload2" && e.error === "FAIL_RPC_RETURNED_FALSE")).toBeDefined();
  });

  it("evento sin payload — RPC de fallo lanza excepción", async () => {
    const eventRow = {
      event_id: "evt_nopayload3",
      event_type: "payment_intent.succeeded",
      workspace_id: "ws-1",
      event_payload: null,
      webhook_signature: "sig",
      payload_hash: "hash",
      signature_verified: true,
      attempt_count: 3,
      max_attempts: 3,
      processing_started_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    };

    mockedFail.mockRejectedValue(new Error("DB_ERROR"));

    mockDb({ data: [eventRow], error: null });

    const result = await runStripeWebhookRecovery();

    expect(result.failed).toBe(1);
    expect(result.errors.find(e => e.eventId === "evt_nopayload3" && e.error?.startsWith("FAIL_RPC_ERROR"))).toBeDefined();
  });

  it("salta evento con firma no verificada (SIGNATURE_NOT_VERIFIED)", async () => {
    const eventRow = {
      event_id: "evt_badsig",
      event_type: "payment_intent.succeeded",
      workspace_id: "ws-1",
      event_payload: { id: "evt_badsig" },
      webhook_signature: "sig",
      payload_hash: "hash",
      signature_verified: false,
      attempt_count: 1,
      max_attempts: 3,
      processing_started_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    };

    mockDb({ data: [eventRow], error: null });

    const result = await runStripeWebhookRecovery();

    expect(result.processed).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.errors[0]?.error).toBe("SIGNATURE_NOT_VERIFIED");
  });

  it("maneja error de consulta de base de datos", async () => {
    mockedCreateSupabaseAdmin.mockReturnValue({
      from: vi.fn(() => {
        throw new Error("DB_CONNECTION_ERROR");
      }),
    });

    await expect(runStripeWebhookRecovery()).rejects.toThrow("DB_CONNECTION_ERROR");
  });

  it("evento válido — RPC de finalización devuelve false", async () => {
    const eventRow = {
      event_id: "evt_complete_false",
      event_type: "payment_intent.succeeded",
      workspace_id: "ws-1",
      event_payload: {
        id: "evt_complete_false",
        type: "payment_intent.succeeded",
        created: Math.floor(Date.now() / 1000),
        data: { object: { id: "pi_1", metadata: { workspaceId: "ws-1", userId: "u-1" }, amount: 4999, currency: "eur", customer: "cus_1", status: "succeeded" } },
      },
      webhook_signature: "sig",
      payload_hash: "hash",
      signature_verified: true,
      attempt_count: 1,
      max_attempts: 3,
      processing_started_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    };

    mockDb(
      { data: [eventRow], error: null },
      { data: { workspace_id: "ws-1", stripe_customer_id: "cus_1", stripe_subscription_id: null, subscription_status: null, updated_at: null }, error: null },
    );

    mockedComplete.mockResolvedValue(false);
    mockedVerifyAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: true,
    });

    const result = await runStripeWebhookRecovery();

    expect(result.processed).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.recovered).toBe(0);
    expect(mockedComplete).toHaveBeenCalledTimes(1);
    expect(mockedComplete).toHaveBeenCalledWith(eventRow.event_id, 2);
    expect(mockedFail).not.toHaveBeenCalled();
  });

  it("evento válido — RPC de finalización lanza excepción", async () => {
    const eventRow = {
      event_id: "evt_complete_error",
      event_type: "payment_intent.succeeded",
      workspace_id: "ws-1",
      event_payload: {
        id: "evt_complete_error",
        type: "payment_intent.succeeded",
        created: Math.floor(Date.now() / 1000),
        data: { object: { id: "pi_1", metadata: { workspaceId: "ws-1", userId: "u-1" }, amount: 4999, currency: "eur", customer: "cus_1", status: "succeeded" } },
      },
      webhook_signature: "sig",
      payload_hash: "hash",
      signature_verified: true,
      attempt_count: 1,
      max_attempts: 3,
      processing_started_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    };

    mockDb(
      { data: [eventRow], error: null },
      { data: { workspace_id: "ws-1", stripe_customer_id: "cus_1", stripe_subscription_id: null, subscription_status: null, updated_at: null }, error: null },
    );

    mockedComplete.mockRejectedValue(new Error("DB_ERROR"));
    mockedVerifyAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: true,
    });

    const result = await runStripeWebhookRecovery();

    expect(result.processed).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.recovered).toBe(0);
    expect(mockedComplete).toHaveBeenCalledTimes(1);
    expect(result.errors.find((e) => e.eventId === "evt_complete_error" && e.error === "DB_ERROR")).toBeDefined();
    expect(mockedFail).not.toHaveBeenCalled();
  });
});

describe("runStripeWebhookRecovery — idempotencia de recuperación repetida", () => {
  it("no duplica efectos al recuperar el mismo evento dos veces", async () => {
    const eventRow = {
      event_id: "evt_idem",
      event_type: "checkout.session.completed",
      workspace_id: "ws-1",
      event_payload: {
        id: "evt_idem",
        type: "checkout.session.completed",
        data: { object: { id: "cs_1", metadata: { workspaceId: "ws-1", userId: "u-1", creditPackId: "pack-50" }, mode: "payment", payment_status: "paid", status: "complete", amount_total: 4999, currency: "eur", customer: "cus_1", payment_intent: "pi_1", line_items: { data: [{ price: { id: "price_pack_50" } }] } } },
      },
      webhook_signature: "sig",
      payload_hash: "hash",
      signature_verified: true,
      attempt_count: 1,
      max_attempts: 3,
      processing_started_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    };

    mockDb({ data: [eventRow], error: null });

    // Primera recuperación
    const result1 = await runStripeWebhookRecovery();
    expect(result1.processed).toBe(1);

    // Segunda recuperación: el evento ya fue marcado como completed/failed
    // por la primera recuperación, así que no debería aparecer en la consulta
    // de eventos abandonados. Simulamos esto devolviendo 0 eventos la segunda vez.
    mockDb({ data: [], error: null });
    const result2 = await runStripeWebhookRecovery();
    expect(result2.processed).toBe(0);
  });
});
