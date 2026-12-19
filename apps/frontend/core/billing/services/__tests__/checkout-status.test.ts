// ============================================================
// Pruebas unitarias — core/billing/services/checkout.service.ts
// handleCheckoutStatusRequest: recuperación por operationId y seguridad.
// No conecta a Supabase local ni remoto. No ejecuta SQL. Usa mocks.
// ============================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

import { handleCheckoutStatusRequest } from "@/core/billing/services/checkout.service";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: vi.fn(),
}));

const mockedCreateSupabaseAdmin = vi.mocked(createSupabaseAdmin);

type Role = "owner" | "admin" | "viewer";

function makeContext(
  role: Role = "owner",
  workspaceId: string = "ws-owner-1",
  userId: string = "u-owner-1",
) {
  return {
    role,
    workspaceId,
    userId,
  } as any;
}

function makeRequest(url: string): Request {
  return new Request(`http://localhost${url}`);
}

function chainable(result: { data: any; error: any }) {
  const chain: any = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    filter: vi.fn(() => chain),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

function mockAdmin(tableResults: Record<string, { data: any; error: any }>) {
  const from = vi.fn((table: string) => {
    const result = tableResults[table] ?? { data: null, error: null };
    return chainable(result);
  });
  mockedCreateSupabaseAdmin.mockReturnValue({ from });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("handleCheckoutStatusRequest — seguridad y workspace autenticado", () => {
  it("rechaza rol sin permiso (viewer)", async () => {
    const res = await handleCheckoutStatusRequest(
      makeContext("viewer"),
      makeRequest("/api/billing/checkout-status?operationId=op-1"),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("WORKSPACE_BILLING_PERMISSION_DENIED");
  });

  it("rechaza workspaceId del cliente que no coincide con el autenticado", async () => {
    mockAdmin({});
    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?workspaceId=ws-otro&operationId=op-1"),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("WORKSPACE_ID_MISMATCH");
  });

  it("rechaza solicitud sin identificador de operación", async () => {
    mockAdmin({});
    const res = await handleCheckoutStatusRequest(
      makeContext("owner"),
      makeRequest("/api/billing/checkout-status"),
    );
    expect(res.status).toBe(400);
  });

  it("acepta workspaceId coincidente enviado por el cliente", async () => {
    mockAdmin({
      credit_purchases: {
        data: { status: "completed", idempotency_key: "stripe:credit-purchase:pi_pack_1" },
        error: null,
      },
    });
    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?workspaceId=ws-owner-1&operationId=op-pack-1&productType=creditPack"),
    );
    expect(res.status).toBe(200);
  });
});

describe("handleCheckoutStatusRequest — recuperación de pack por operationId", () => {
  const packs: Array<{ id: string; credits: number; price: number }> = [
    { id: "pack-50", credits: 50, price: 49.99 },
    { id: "pack-100", credits: 100, price: 89.99 },
    { id: "pack-250", credits: 250, price: 199.99 },
  ];

  it.each(packs)("devuelve confirmed para pack $id ($credits créditos, €$price)", async ({ id, credits, price }) => {
    mockAdmin({
      credit_purchases: {
        data: {
          status: "completed",
          idempotency_key: `stripe:credit-purchase:pi_${id}`,
          metadata: { creditPackId: id, operationId: `op-${id}` },
        },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest(`/api/billing/checkout-status?operationId=op-${id}&productType=creditPack`),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("confirmed");
    expect(body.type).toBe("credits");
  });

  it("devuelve pending para pack-50 cuando compra no está completada", async () => {
    mockAdmin({
      credit_purchases: {
        data: { status: "pending", idempotency_key: "stripe:credit-purchase:pi_pack-50" },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?operationId=op-pack-50&productType=creditPack"),
    );

    const body = await res.json();
    expect(body.status).toBe("pending");
    expect(body.type).toBe("credits");
  });

  it("devuelve 404 OPERATION_NOT_FOUND cuando no existe la operación de pack", async () => {
    mockAdmin({
      credit_purchases: { data: null, error: null },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?operationId=op-inexistente&productType=creditPack"),
    );

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("OPERATION_NOT_FOUND");
  });

  it("filtra por workspace autenticado (no consulta operaciones de otro workspace)", async () => {
    mockAdmin({
      credit_purchases: { data: null, error: null },
    });

    await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?operationId=op-pack-1&productType=creditPack"),
    );

    const fromMock = mockedCreateSupabaseAdmin().from;
    expect(fromMock).toHaveBeenCalledWith("credit_purchases");
    // Obtener el chainable devuelto por from("credit_purchases")
    const chainMock = fromMock.mock.results[0].value;
    expect(chainMock.eq).toHaveBeenCalledWith("workspace_id", "ws-owner-1");
    expect(chainMock.filter).toHaveBeenCalledWith("metadata->>operationId", "eq", "op-pack-1");
  });

  it("no concede créditos desde el endpoint de consulta de estado (solo lectura)", async () => {
    mockAdmin({
      credit_purchases: {
        data: { status: "completed", idempotency_key: "stripe:credit-purchase:pi_pack-50" },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?operationId=op-pack-1&productType=creditPack"),
    );

    const body = await res.json();
    expect(body.status).toBe("confirmed");
    expect(body.creditsGranted).toBeUndefined();
    expect(body.amount).toBeUndefined();
    expect(body.credits).toBeUndefined();
  });
});

describe("handleCheckoutStatusRequest — recuperación de suscripción por subscriptionId", () => {
  const plans: Array<{ plan: string; interval: string }> = [
    { plan: "pro", interval: "month" },
    { plan: "pro", interval: "quarter" },
    { plan: "pro", interval: "year" },
    { plan: "premium", interval: "month" },
    { plan: "premium", interval: "quarter" },
    { plan: "premium", interval: "year" },
  ];

  it.each(plans)("devuelve confirmed para $plan $interval activa", async ({ plan, interval }) => {
    mockAdmin({
      workspace_billing: {
        data: {
          subscription_status: "active",
          stripe_subscription_id: `sub_${plan}_${interval}`,
          plan,
        },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest(`/api/billing/checkout-status?subscriptionId=sub_${plan}_${interval}`),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("confirmed");
    expect(body.type).toBe("subscription");
    expect(body.plan).toBe(plan);
  });

  it("devuelve pending cuando la suscripción no está activa", async () => {
    mockAdmin({
      workspace_billing: {
        data: {
          subscription_status: "past_due",
          stripe_subscription_id: "sub_pro_month",
          plan: "pro",
        },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?subscriptionId=sub_pro_month"),
    );

    const body = await res.json();
    expect(body.status).toBe("pending");
    expect(body.type).toBe("subscription");
  });

  it("devuelve pending cuando subscriptionId no coincide con workspace_billing", async () => {
    mockAdmin({
      workspace_billing: {
        data: {
          subscription_status: "active",
          stripe_subscription_id: "sub_pro_month",
          plan: "pro",
        },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?subscriptionId=sub_otra"),
    );

    const body = await res.json();
    expect(body.status).toBe("pending");
  });

  it("no considera activa una suscripción solo porque exista workspace_billing con active si no coincide el ID", async () => {
    mockAdmin({
      workspace_billing: {
        data: {
          subscription_status: "active",
          stripe_subscription_id: "sub_pro_month",
          plan: "pro",
        },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?subscriptionId=sub_diferente"),
    );

    const body = await res.json();
    expect(body.status).toBe("pending");
    expect(body.status).not.toBe("confirmed");
  });
});

describe("handleCheckoutStatusRequest — recuperación de suscripción por operationId", () => {
  it("documenta la limitación del esquema: no se puede recuperar suscripción solo por operationId", async () => {
    mockAdmin({});

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?operationId=op-sub-1&productType=subscription"),
    );

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("OPERATION_NOT_FOUND");
    expect(body.detail).toContain("subscriptionId");
  });

  it("rechaza operationId sin productType para suscripción (usa 404 por defecto)", async () => {
    mockAdmin({});

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?operationId=op-sub-1"),
    );

    // Sin productType, se intenta como pack primero (credit_purchases), no se encuentra, 404
    expect(res.status).toBe(404);
  });
});

describe("handleCheckoutStatusRequest — recupero de PaymentIntent por ID directo", () => {
  it("devuelve confirmed cuando credit_purchases está completada por paymentIntentId", async () => {
    mockAdmin({
      credit_purchases: {
        data: { status: "completed", idempotency_key: "stripe:credit-purchase:pi_pack_123" },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?paymentIntentId=pi_pack_123"),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("confirmed");
    expect(body.type).toBe("credits");
  });

  it("devuelve pending cuando credit_purchases está pendiente por paymentIntentId", async () => {
    mockAdmin({
      credit_purchases: {
        data: { status: "pending", idempotency_key: "stripe:credit-purchase:pi_pack_123" },
        error: null,
      },
    });

    const res = await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?paymentIntentId=pi_pack_123"),
    );

    const body = await res.json();
    expect(body.status).toBe("pending");
    expect(body.type).toBe("credits");
  });

  it("filtra paymentIntentId por workspace autenticado", async () => {
    mockAdmin({
      credit_purchases: { data: null, error: null },
    });

    await handleCheckoutStatusRequest(
      makeContext("owner", "ws-owner-1"),
      makeRequest("/api/billing/checkout-status?paymentIntentId=pi_pack_123"),
    );

    const fromMock = mockedCreateSupabaseAdmin().from;
    expect(fromMock).toHaveBeenCalledWith("credit_purchases");
    const chainMock = fromMock.mock.results[0].value;
    expect(chainMock.eq).toHaveBeenCalledWith("workspace_id", "ws-owner-1");
    expect(chainMock.eq).toHaveBeenCalledWith("provider_payment_id", "pi_pack_123");
  });
});
