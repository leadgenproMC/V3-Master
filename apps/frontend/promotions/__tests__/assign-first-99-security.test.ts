// ============================================================
// Pruebas unitarias — Seguridad de assign_first_99_promotion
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

import { assignFirst99Promotion } from "../repositories/first-99-promotion.repository";

describe("assignFirst99Promotion — seguridad", () => {
  beforeEach(() => {
    mockRpcVar = vi.fn();
  });

  it("asigna promoción al propio usuario (llamada válida)", async () => {
    mockRpcVar.mockResolvedValue({
      data: {
        id: "ent-1",
        user_id: "user-1",
        workspace_id: "ws-1",
        promotion_code: "FIRST_99_2026",
        promotion_rank: 1,
        monthly_credits: 70,
        active: true,
      },
      error: null,
    });

    const result = await assignFirst99Promotion("user-1", "ws-1");

    expect(mockRpcVar).toHaveBeenCalledWith("assign_first_99_promotion", {
      p_user_id: "user-1",
      p_workspace_id: "ws-1",
      p_assigned_at: null,
    });
    expect(result?.user_id).toBe("user-1");
    expect(result?.promotion_rank).toBe(1);
  });

  it("rechaza asignar a otro usuario (PROMOTION_USER_MISMATCH)", async () => {
    mockRpcVar.mockResolvedValue({
      data: null,
      error: { message: "PROMOTION_USER_MISMATCH", code: "42501" },
    });

    await expect(
      assignFirst99Promotion("user-2", "ws-1"),
    ).rejects.toThrow("PROMOTION_USER_MISMATCH");
  });

  it("retorna null cuando la promoción ya está asignada (idempotente)", async () => {
    mockRpcVar.mockResolvedValue({ data: null, error: null });

    const result = await assignFirst99Promotion("user-1", "ws-1");

    expect(result).toBeNull();
  });

  it("incluye p_assigned_at cuando se proporciona", async () => {
    mockRpcVar.mockResolvedValue({
      data: {
        id: "ent-1",
        user_id: "user-1",
        workspace_id: "ws-1",
        promotion_code: "FIRST_99_2026",
        promotion_rank: 1,
        monthly_credits: 70,
        active: true,
      },
      error: null,
    });

    await assignFirst99Promotion("user-1", "ws-1", "2026-11-01T00:00:00Z");

    expect(mockRpcVar).toHaveBeenCalledWith("assign_first_99_promotion", {
      p_user_id: "user-1",
      p_workspace_id: "ws-1",
      p_assigned_at: "2026-11-01T00:00:00Z",
    });
  });
});
