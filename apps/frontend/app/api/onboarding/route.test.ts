import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockAuthGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      getUser: mockAuthGetUser,
    },
    from: mockFrom,
    rpc: mockRpc,
  })),
}));

describe("app/api/onboarding/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockRpc.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("usuario no autenticado: devuelve 401", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: null },
      error: new Error("Not authenticated"),
    });

    const { POST } = await import("./route.ts");

    const response = await POST(
      new Request("http://localhost:3002/api/onboarding")
    );

    expect(response.status).toBe(401);
  });

  it("error de base de datos no se presenta como éxito: devuelve 500", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: "user-3", email: "test@example.com" } },
      error: null,
    });

    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () =>
            Promise.resolve({ data: null, error: new Error("DB error") }),
        }),
      }),
    }));

    const { POST } = await import("./route.ts");

    const response = await POST(
      new Request("http://localhost:3002/api/onboarding")
    );

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toBe("Onboarding failed");
  });
});
