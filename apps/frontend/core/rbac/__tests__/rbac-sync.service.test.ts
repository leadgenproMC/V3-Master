import { beforeEach, describe, expect, it, vi } from "vitest";
const { mockCreateSupabaseAdmin } = vi.hoisted(() => ({
  mockCreateSupabaseAdmin: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: mockCreateSupabaseAdmin,
}));
import { PLAN_FEATURE_MAP } from "@/core/billing/catalog/plan-feature.catalog";
import { refreshWorkspacePermissions } from "../services/rbac-sync.service";
function configureSupabase(
  plan: string,
  subscriptionStatus: string | null,
) {
  const maybeSingle = vi.fn()
    .mockResolvedValueOnce({
      data: { id: "ws-1" },
      error: null,
    })
    .mockResolvedValueOnce({
      data: {
        plan,
        subscription_status: subscriptionStatus,
      },
      error: null,
    });
  const builder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle,
  };
  const from = vi.fn().mockReturnValue(builder);
  mockCreateSupabaseAdmin.mockReturnValue({ from });
  return { from, builder, maybeSingle };
}
describe("refreshWorkspacePermissions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  it.each([
    ["active", "pro", "pro"],
    ["trialing", "premium", "premium"],
    ["past_due", "pro", "free"],
    ["payment_failed", "pro", "free"],
    ["incomplete", "pro", "free"],
    ["incomplete_expired", "pro", "free"],
    ["unpaid", "premium", "free"],
    ["paused", "premium", "free"],
    ["canceled", "premium", "free"],
    [null, "pro", "free"],
  ] as const)(
    "aplica el estado %s sin alterar el plan contractual",
    async (status, contractualPlan, effectivePlan) => {
      const { from, builder } = configureSupabase(
        contractualPlan,
        status,
      );
      const result = await refreshWorkspacePermissions("ws-1");
      expect(from).toHaveBeenNthCalledWith(1, "workspaces");
      expect(from).toHaveBeenNthCalledWith(2, "workspace_billing");
      expect(builder.select).toHaveBeenNthCalledWith(1, "id");
      expect(builder.select).toHaveBeenNthCalledWith(
        2,
        "plan, subscription_status",
      );
      expect(result).toEqual({
        workspaceId: "ws-1",
        plan: contractualPlan,
        features: PLAN_FEATURE_MAP[effectivePlan],
      });
    },
  );
  it("rechaza un workspace inexistente", async () => {
    const maybeSingle = vi.fn().mockResolvedValueOnce({
      data: null,
      error: null,
    });
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle,
    };
    mockCreateSupabaseAdmin.mockReturnValue({
      from: vi.fn().mockReturnValue(builder),
    });
    await expect(
      refreshWorkspacePermissions("ws-missing"),
    ).rejects.toThrow("WORKSPACE_NOT_FOUND");
  });
  it("rechaza un plan contractual inválido", async () => {
    const maybeSingle = vi.fn()
      .mockResolvedValueOnce({
        data: { id: "ws-1" },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          plan: "unknown",
          subscription_status: "active",
        },
        error: null,
      });
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle,
    };
    mockCreateSupabaseAdmin.mockReturnValue({
      from: vi.fn().mockReturnValue(builder),
    });
    await expect(
      refreshWorkspacePermissions("ws-1"),
    ).rejects.toThrow("INVALID_WORKSPACE_PLAN");
  });
  it("rechaza un identificador de workspace vacío", async () => {
    await expect(
      refreshWorkspacePermissions(""),
    ).rejects.toThrow("WORKSPACE_ID_REQUIRED");
    expect(mockCreateSupabaseAdmin).not.toHaveBeenCalled();
  });
});