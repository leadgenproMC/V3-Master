import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/workspace/getWorkspaceOrFail", () => ({
  getWorkspaceContext: vi.fn(),
}));

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace/getWorkspaceOrFail";
import { getWorkspaceEntitlements } from "../billing-entitlements.service";

const mockedCreateSupabaseServerClient = vi.mocked(createSupabaseServerClient);
const mockedGetWorkspaceContext = vi.mocked(getWorkspaceContext);

function chainable(result: { data: any; error: any }) {
  const chain: any = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

function mockSupabaseResponse(plan: string, subscriptionStatus: string | null) {
  const fromMock = vi.fn().mockReturnValue(
    chainable({
      data: { plan, subscription_status: subscriptionStatus },
      error: null,
    })
  );
  mockedCreateSupabaseServerClient.mockReturnValue({
    from: fromMock,
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: "user-1" } },
        error: null,
      }),
    },
  } as any);
  return fromMock;
}

describe("getWorkspaceEntitlements — todos los estados de suscripción", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedGetWorkspaceContext.mockResolvedValue({
      workspaceId: "ws-1",
      role: "owner",
    } as any);
  });

  it.each([
    // estado, plan_contractual, efectivo, tieneBillingWrite, tieneAiGenerate
    ["active", "pro", "pro", false, true],
    ["trialing", "premium", "premium", true, true],
    ["past_due", "pro", "free", false, true],
    ["payment_failed", "pro", "free", false, true],
    ["incomplete", "pro", "free", false, true],
    ["incomplete_expired", "pro", "free", false, true],
    ["unpaid", "premium", "free", false, true],
    ["paused", "premium", "free", false, true],
    ["canceled", "premium", "free", false, true],
    [null, "pro", "free", false, true],
  ])(
    "estado=%s, plan_contractual=%s → efectivo=%s",
    async (status, contractualPlan, expectedEffective, expectedBillingWrite, expectedAiGenerate) => {
      mockSupabaseResponse(contractualPlan, status);

      const result = await getWorkspaceEntitlements("user-1", "ws-1");

      expect(result.plan).toBe(contractualPlan);
      expect(result.effectivePlan).toBe(expectedEffective);
      const hasBillingWrite = result.features.includes("billing.write");
      const hasAiGenerate = result.features.includes("ai.generate");
      expect(hasBillingWrite).toBe(expectedBillingWrite);
      expect(hasAiGenerate).toBe(expectedAiGenerate);
    }
  );

  it("no convierte el plan contractual a FREE al revocar", async () => {
    mockSupabaseResponse("premium", "canceled");

    const result = await getWorkspaceEntitlements("user-1", "ws-1");

    expect(result.plan).toBe("premium");
    expect(result.effectivePlan).toBe("free");
    expect(result.subscriptionStatus).toBe("canceled");
  });

  it("lanza WORKSPACE_BILLING_NOT_FOUND cuando no hay registro", async () => {
    const fromMock = vi.fn().mockReturnValue(chainable({ data: null, error: null }));
    mockedCreateSupabaseServerClient.mockReturnValue({
      from: fromMock,
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-1" } },
          error: null,
        }),
      },
    } as any);

    await expect(
      getWorkspaceEntitlements("user-1", "ws-1")
    ).rejects.toThrow("WORKSPACE_BILLING_NOT_FOUND");
  });

  it("lanza INVALID_WORKSPACE_PLAN cuando el plan no es válido", async () => {
    const fromMock = vi.fn().mockReturnValue(chainable({
      data: { plan: "unknown", subscription_status: "active" },
      error: null,
    }));
    mockedCreateSupabaseServerClient.mockReturnValue({
      from: fromMock,
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-1" } },
          error: null,
        }),
      },
    } as any);

    await expect(
      getWorkspaceEntitlements("user-1", "ws-1")
    ).rejects.toThrow("INVALID_WORKSPACE_PLAN");
  });

  it("getWorkspaceFeatures no devuelve billing.write cuando plan free (independiente de suscripción)", async () => {
    mockSupabaseResponse("free", "past_due");

    const { getWorkspaceFeatures } = await import(
      "../billing-entitlements.service"
    );
    const features = await getWorkspaceFeatures("user-1", "ws-1");

    expect(features).not.toContain("billing.write");
    // ai.generate está en el plan free, por tanto sigue disponible
    expect(features).toContain("ai.generate");
  });

  it("getWorkspacePlan devuelve plan contractual incluso cuando no elegible", async () => {
    mockSupabaseResponse("pro", "canceled");

    const { getWorkspacePlan } = await import(
      "../billing-entitlements.service"
    );
    const plan = await getWorkspacePlan("user-1", "ws-1");

    expect(plan).toBe("pro");
  });
});
