// ============================================================
// Pruebas unitarias — credits.repository.getWorkspaceCredits
// ============================================================
// Prueba la consulta de saldo de créditos usando .maybeSingle().
// Verifica: fila existente, ausencia de fila, error de consulta.
// ============================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock de createSupabaseServerClient
const mockSupabase = {
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
  single: vi.fn(),
};
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => mockSupabase),
}));

import { getWorkspaceCredits } from "../repositories/credits.repository";

describe("getWorkspaceCredits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retorna los datos del saldo cuando existe una fila", async () => {
    const mockData = {
      workspace_id: "ws-1",
      balance: 100,
      updated_at: "2026-01-01T00:00:00Z",
    };

    mockSupabase.from.mockReturnValue(
      mockSupabase
    );
    mockSupabase.select.mockReturnValue(mockSupabase);
    mockSupabase.eq.mockReturnValue(mockSupabase);
    mockSupabase.single.mockResolvedValue({
      data: { workspace_id: "ws-1" },
      error: null,
    });
    mockSupabase.maybeSingle.mockResolvedValue({
      data: mockData,
      error: null,
    });

    const result = await getWorkspaceCredits("ws-1", "user-1");

    expect(result).toEqual(mockData);
    expect(mockSupabase.from).toHaveBeenCalledWith("workspace_credits");
    expect(mockSupabase.select).toHaveBeenCalledWith("*");
    expect(mockSupabase.eq).toHaveBeenCalledWith("workspace_id", "ws-1");
    expect(mockSupabase.maybeSingle).toHaveBeenCalled();
  });

  it("retorna null cuando no existe fila de créditos", async () => {
    mockSupabase.from.mockReturnValue(mockSupabase);
    mockSupabase.select.mockReturnValue(mockSupabase);
    mockSupabase.eq.mockReturnValue(mockSupabase);
    mockSupabase.single.mockResolvedValue({
      data: { workspace_id: "ws-1" },
      error: null,
    });
    mockSupabase.maybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    const result = await getWorkspaceCredits("ws-1", "user-1");

    expect(result).toBeNull();
  });

  it("lanza error cuando hay un error de consulta", async () => {
    mockSupabase.from.mockReturnValue(mockSupabase);
    mockSupabase.select.mockReturnValue(mockSupabase);
    mockSupabase.eq.mockReturnValue(mockSupabase);
    mockSupabase.single.mockResolvedValue({
      data: { workspace_id: "ws-1" },
      error: null,
    });
    mockSupabase.maybeSingle.mockResolvedValue({
      data: null,
      error: { message: "PGRST116", code: "PGRST116" },
    });

    await expect(
      getWorkspaceCredits("ws-1", "user-1"),
    ).rejects.toThrow("PGRST116");
  });

  it("lanza error cuando no hay membresía en el workspace", async () => {
    mockSupabase.from.mockReturnValueOnce(mockSupabase);
    mockSupabase.select.mockReturnValueOnce(mockSupabase);
    mockSupabase.eq.mockReturnValueOnce(mockSupabase);
    mockSupabase.eq.mockReturnValueOnce(mockSupabase);
    mockSupabase.single.mockResolvedValueOnce({
      data: null,
      error: { message: "No rows" },
    });

    // El primer from/select/eq/eq/single es para workspace_members
    await expect(
      getWorkspaceCredits("ws-1", "user-1"),
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
  });
});
