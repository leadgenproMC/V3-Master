// ============================================================
// Pruebas unitarias — grant_promotion_monthly_credits (RPC)
// ============================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

var mockRpcVar: ReturnType<typeof vi.fn>;

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: vi.fn(() => ({
    get rpc() {
      return mockRpcVar;
    },
  })),
}));

import { grantPromotionMonthlyCredits } from "../repositories/first-99-promotion.repository";

describe("grantPromotionMonthlyCredits", () => {
  beforeEach(() => {
    mockRpcVar = vi.fn();
  });

  it("concede créditos mensuales y retorna el nuevo balance", async () => {
    mockRpcVar.mockResolvedValue({ data: 170, error: null });

    const result = await grantPromotionMonthlyCredits("user-1", "ws-1");

    expect(mockRpcVar).toHaveBeenCalledWith("grant_promotion_monthly_credits", {
      p_user_id: "user-1",
      p_workspace_id: "ws-1",
    });
    expect(result).toBe(170);
  });

  it("lanza error cuando la RPC falla", async () => {
    mockRpcVar.mockResolvedValue({
      data: null,
      error: { message: "WORKSPACE_MEMBERSHIP_REQUIRED", code: "42501" },
    });

    await expect(
      grantPromotionMonthlyCredits("user-1", "ws-1"),
    ).rejects.toThrow("WORKSPACE_MEMBERSHIP_REQUIRED");
  });

  it("retorna null cuando la promoción no está vigente", async () => {
    mockRpcVar.mockResolvedValue({ data: null, error: null });

    const result = await grantPromotionMonthlyCredits("user-1", "ws-1");

    expect(result).toBeNull();
  });
});
