import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock del cliente Supabase servidor
const mockRpc = vi.fn();
const mockGetUser = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
    rpc: mockRpc,
  })),
}));

import { getEnrichedSession } from "@/lib/auth/jwt";

describe("getEnrichedSession", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("debe devolver null cuando no hay usuario autenticado", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const result = await getEnrichedSession();

    expect(result).toBeNull();
  });

  it("debe devolver null cuando hay error de autenticación", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error("invalid session") });

    const result = await getEnrichedSession();

    expect(result).toBeNull();
  });

  it("no debe conceder privilegios globales a partir de user_metadata.role", async () => {
    // El usuario tiene role = 'superadmin' en user_metadata (editable)
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "user-123",
          email: "user@test.com",
          user_metadata: { role: "superadmin" },
        },
      },
    });

    // La RPC devuelve false porque no hay nada en raw_app_meta_data
    mockRpc.mockResolvedValue({ data: false, error: null });

    const result = await getEnrichedSession();

    expect(result?.globalRole).toBeNull();
    expect(result?.permissions).toEqual([]);
    // user_metadata no se usa para autorización
  });

  it("debe conceder rol global superadmin solo desde raw_app_meta_data", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "user-456",
          email: "admin@test.com",
          user_metadata: {}, // sin role en user_metadata
        },
      },
    });

    // raw_app_meta_data tiene el rol superadmin
    mockRpc.mockResolvedValue({ data: true, error: null });

    const result = await getEnrichedSession();

    expect(result?.globalRole).toBe("superadmin");
    expect(result?.permissions).toContain("platform:manage");
  });

  it("debe conceder rol global platform_admin solo desde raw_app_meta_data", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "user-789",
          email: "platform@test.com",
          user_metadata: {},
        },
      },
    });

    mockRpc.mockResolvedValue({ data: false, error: null }); // is_superadmin = false
    // Llamada a is_platform_admin
    mockRpc.mockResolvedValueOnce({ data: false, error: null })
      .mockResolvedValue({ data: true, error: null }); // is_platform_admin = true

    const result = await getEnrichedSession();

    expect(result?.globalRole).toBe("platform_admin");
    expect(result?.permissions).toContain("platform:read");
    expect(result?.permissions).toContain("platform:manage_settings");
    expect(result?.permissions).not.toContain("*"); // no es superadmin
  });

  it("debe fallar de forma segura ante error de RPC", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "user-123",
          email: "user@test.com",
          user_metadata: {},
        },
      },
    });

    // RPC falla con error de red
    mockRpc.mockRejectedValue(new Error("network error"));

    await expect(getEnrichedSession()).rejects.toThrow("network error");
  });

  it("debe mantener separados globalRole y workspaceRole", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "user-999",
          email: "user@test.com",
          user_metadata: { role: "owner" }, // rol en user_metadata NO debe usarse
        },
      },
    });

    mockRpc.mockResolvedValue({ data: false, error: null });

    const result = await getEnrichedSession();

    expect(result?.globalRole).toBeNull();
    expect(result?.workspaceRole).toBeNull();
    expect(result?.permissions).toEqual([]);
    // user_metadata.role = "owner" no se usa para permisos
  });
});
