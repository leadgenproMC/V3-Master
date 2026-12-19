// ============================================================
// Pruebas unitarias — getWorkspaceCreditBalanceApplication
// ============================================================
// Prueba la capa de aplicación para el balance de créditos.
// Verifica manejo de: saldo válido, ausencia de fila, error de consulta.
// Ejecutar con: node --test --experimental-strip-types
// ============================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/core/credits/services/credit.service", () => ({
  CreditService: {
    getCredits: vi.fn(),
  },
}));

import { CreditService } from "@/core/credits/services/credit.service";
import { getWorkspaceCreditBalanceApplication } from "../application/get-workspace-credit-balance.application";

// Mock de CreditService
const mockGetCredits = vi.mocked(CreditService.getCredits);

describe("getWorkspaceCreditBalanceApplication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retorna el saldo cuando existe una fila válida", async () => {
    mockGetCredits.mockResolvedValue({ balance: 150 });

    const result = await getWorkspaceCreditBalanceApplication("ws-1", "user-1");

    expect(result).toBe(150);
    expect(mockGetCredits).toHaveBeenCalledWith("ws-1", "user-1");
  });

  it("retorna 0 cuando el saldo es cero (saldo cero legítimo)", async () => {
    mockGetCredits.mockResolvedValue({ balance: 0 });

    const result = await getWorkspaceCreditBalanceApplication("ws-1", "user-1");

    expect(result).toBe(0);
  });

  it("retorna null cuando no existe fila de créditos", async () => {
    mockGetCredits.mockResolvedValue(null);

    const result = await getWorkspaceCreditBalanceApplication("ws-1", "user-1");

    expect(result).toBeNull();
  });

  it("lanza error cuando el balance no es un número válido", async () => {
    mockGetCredits.mockResolvedValue({ balance: "invalid" });

    await expect(
      getWorkspaceCreditBalanceApplication("ws-1", "user-1"),
    ).rejects.toThrow("WORKSPACE_CREDIT_BALANCE_INVALID");
  });

  it("lanza error cuando el balance es negativo", async () => {
    mockGetCredits.mockResolvedValue({ balance: -5 });

    await expect(
      getWorkspaceCreditBalanceApplication("ws-1", "user-1"),
    ).rejects.toThrow("WORKSPACE_CREDIT_BALANCE_INVALID");
  });

  it("propaga errores del repositorio", async () => {
    mockGetCredits.mockRejectedValue(new Error("WORKSPACE_ACCESS_DENIED"));

    await expect(
      getWorkspaceCreditBalanceApplication("ws-1", "user-1"),
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
  });
});
