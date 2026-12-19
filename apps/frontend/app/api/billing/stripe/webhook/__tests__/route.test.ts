// ============================================================
// Pruebas unitarias — app/api/billing/stripe/webhook/route.ts
// Pruebas de nivel ruta para payment_intent.succeeded y
// payment_intent.payment_failed: asociación no verificada y
// resultados de RPC (fail/complete).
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
}));

vi.mock("@/core/repositories/credits.repository", () => ({
  getWorkspaceCreditsAdmin: vi.fn(),
}));

vi.mock("@/core/billing/stripe/stripe.client", () => ({
  getStripeClient: vi.fn(),
}));

vi.mock(
  "@/app/api/billing/stripe/webhook-processing.service",
  () => ({
    verifyWorkspaceAssociation: vi.fn(),
  })
);

import { POST } from "../route.ts";
import { getStripeClient } from "@/core/billing/stripe/stripe.client";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const mockedCreateSupabaseAdmin = vi.mocked(createSupabaseAdmin);
const mockedGetStripeClient = vi.mocked(getStripeClient);
import {
  claimStripeWebhookEvent,
  completeStripeWebhookEvent,
  failStripeWebhookEvent,
} from "@/core/repositories/billing.repository";

import {
  verifyWorkspaceAssociation,
} from "@/app/api/billing/stripe/webhook-processing.service";

const mockedClaim = vi.mocked(claimStripeWebhookEvent);
const mockedComplete = vi.mocked(completeStripeWebhookEvent);
const mockedFail = vi.mocked(failStripeWebhookEvent);
import {
  getWorkspaceCreditsAdmin,
} from "@/core/repositories/credits.repository";

const mockedGetWorkspaceCreditsAdmin = vi.mocked(getWorkspaceCreditsAdmin);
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
  mockedGetWorkspaceCreditsAdmin.mockResolvedValue({
    workspace_id: "ws-1",
  });
  mockedVerifyWorkspaceAssociation.mockResolvedValue({
    stripeCustomerId: "cus_1",
    stripeSubscriptionId: null,
    currentStatus: null,
    updatedAt: null,
    associationVerified: true,
  });
});

function mockWorkspaceBilling() {
  mockedCreateSupabaseAdmin.mockReturnValue({
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          workspace_id: "ws-1",
          stripe_customer_id: "cus_1",
          stripe_subscription_id: null,
          subscription_status: null,
          updated_at: "2026-01-01T00:00:00Z",
        },
        error: null,
      }),
    })),
  });
}

describe("webhook route — payment_intent.succeeded", () => {
  it("devuelve 403 cuando asociación no verificada", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: false,
    });

    const event = {
      id: "evt_1",
      type: "payment_intent.succeeded",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      data: {
        object: {
          id: "pi_1",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          amount: 4999,
          currency: "eur",
          status: "succeeded",
          customer: "cus_1",
        },
      },
    };

    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error).toBe("WORKSPACE_ASSOCIATION_NOT_VERIFIED");
    expect(mockedFail).toHaveBeenCalledWith("evt_1", 1, "Workspace association not verified");
  });

  it("devuelve 500 cuando failStripeWebhookEvent devuelve false", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: false,
    });
    mockedFail.mockResolvedValue(false);

    const event = {
      id: "evt_2",
      type: "payment_intent.succeeded",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      data: {
        object: {
          id: "pi_2",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          amount: 4999,
          currency: "eur",
          status: "succeeded",
          customer: "cus_1",
        },
      },
    };

    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
  });

  it("devuelve 500 cuando failStripeWebhookEvent lanza excepción", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: false,
    });
    mockedFail.mockRejectedValue(new Error("DB_ERROR"));

    const event = {
      id: "evt_3",
      type: "payment_intent.succeeded",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      data: {
        object: {
          id: "pi_3",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          amount: 4999,
          currency: "eur",
          status: "succeeded",
          customer: "cus_1",
        },
      },
    };

    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
  });
});

describe("webhook route — processCreditPackPurchase", () => {
  const packEvent = (overrides: Record<string, unknown> = {}) => ({
    id: "evt_pack",
    type: "payment_intent.succeeded",
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    data: {
      object: {
        id: "pi_pack",
        metadata: {
          workspaceId: "ws-1",
          userId: "u-1",
          creditPackId: "pack-invalid",
        },
        amount: 4999,
        currency: "eur",
        status: "succeeded",
        customer: "cus_1",
        ...overrides,
      },
    },
  });

  it("validación de pack: failStripeWebhookEvent devuelve false → 500 (no 400)", async () => {
    mockedFail.mockResolvedValue(false);

    const event = packEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const res = await POST(makeStripeWebhookRequest(event) as Request);

    expect(res.status).toBe(500);
    expect(res.status).not.toBe(400);
  });

  it("validación de pack: failStripeWebhookEvent lanza excepción → 500 (no 400)", async () => {
    mockedFail.mockRejectedValue(new Error("DB_ERROR"));

    const event = packEvent();
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const res = await POST(makeStripeWebhookRequest(event) as Request);

    expect(res.status).toBe(500);
    expect(res.status).not.toBe(400);
  });

  it("acceso al workspace denegado: failStripeWebhookEvent devuelve false → 500 (no 403)", async () => {
    mockedFail.mockResolvedValue(false);
    mockedGetWorkspaceCreditsAdmin.mockResolvedValue(null);

    const event = packEvent({ creditPackId: "pack-50" });
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const res = await POST(makeStripeWebhookRequest(event) as Request);

    expect(res.status).toBe(500);
    expect(res.status).not.toBe(403);
  });

  it("acceso al workspace denegado: failStripeWebhookEvent lanza excepción → 500 (no 403)", async () => {
    mockedFail.mockRejectedValue(new Error("DB_ERROR"));
    mockedGetWorkspaceCreditsAdmin.mockResolvedValue(null);

    const event = packEvent({ creditPackId: "pack-50" });
    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const res = await POST(makeStripeWebhookRequest(event) as Request);

    expect(res.status).toBe(500);
    expect(res.status).not.toBe(403);
  });
});

describe("webhook route — payment_intent.payment_failed", () => {
  it("devuelve 403 cuando asociación no verificada", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: false,
    });

    const event = {
      id: "evt_4",
      type: "payment_intent.payment_failed",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      data: {
        object: {
          id: "pi_4",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          amount: 4999,
          currency: "eur",
          status: "succeeded",
          customer: "cus_1",
        },
      },
    };

    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error).toBe("WORKSPACE_ASSOCIATION_NOT_VERIFIED");
  });

  it("devuelve 500 cuando failStripeWebhookEvent devuelve false", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: false,
    });
    mockedFail.mockResolvedValue(false);

    const event = {
      id: "evt_5",
      type: "payment_intent.payment_failed",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      data: {
        object: {
          id: "pi_5",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          amount: 4999,
          currency: "eur",
          status: "succeeded",
          customer: "cus_1",
        },
      },
    };

    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
  });

  it("devuelve 500 cuando completeStripeWebhookEvent devuelve false (asociación verificada)", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: true,
    });
    mockedComplete.mockResolvedValue(false);

    const event = {
      id: "evt_6",
      type: "payment_intent.payment_failed",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      data: {
        object: {
          id: "pi_6",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          amount: 4999,
          currency: "eur",
          status: "succeeded",
          customer: "cus_1",
        },
      },
    };

    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
  });

  it("devuelve 500 cuando completeStripeWebhookEvent lanza excepción (asociación verificada)", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: true,
    });
    mockedComplete.mockRejectedValue(new Error("DB_ERROR"));

    const event = {
      id: "evt_8",
      type: "payment_intent.payment_failed",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      data: {
        object: {
          id: "pi_8",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          amount: 4999,
          currency: "eur",
          status: "succeeded",
          customer: "cus_1",
        },
      },
    };

    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const req = makeStripeWebhookRequest(event);
    const res = await POST(req as Request);

    expect(res.status).toBe(500);
  });

  it("ningún caso fallido devuelve HTTP 2xx", async () => {
    mockedVerifyWorkspaceAssociation.mockResolvedValue({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: null,
      currentStatus: null,
      updatedAt: null,
      associationVerified: false,
    });
    mockedFail.mockResolvedValue(true);

    const event1 = {
      id: "evt_7",
      type: "payment_intent.succeeded",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      data: {
        object: {
          id: "pi_7",
          metadata: { workspaceId: "ws-1", userId: "u-1" },
          amount: 4999,
          currency: "eur",
          status: "succeeded",
          customer: "cus_1",
        },
      },
    };

    mockedGetStripeClient.mockReturnValue({
      webhooks: {
    constructEvent: vi.fn().mockReturnValue(event1 as unknown as Stripe.Event),
  },
} as unknown as Stripe);

    mockWorkspaceBilling();

    const res1 = await POST(makeStripeWebhookRequest(event1) as Request);
    expect([403, 500]).toContain(res1.status);
    expect(res1.status).toBeGreaterThanOrEqual(400);
  });
});
