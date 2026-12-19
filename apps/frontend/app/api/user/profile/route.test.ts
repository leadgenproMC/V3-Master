import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockAuthGetUser = vi.fn();
const mockFrom = vi.fn();
const mockSelect = vi.fn();
const mockEq = vi.fn();
const mockMaybeSingle = vi.fn();

const mockChain = {
  select: mockSelect,
  eq: mockEq,
  maybeSingle: mockMaybeSingle,
};

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      getUser: mockAuthGetUser,
    },
    from: mockFrom,
  })),
}));

describe("app/api/user/profile/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockFrom.mockReturnValue(mockChain);
    mockSelect.mockReturnValue(mockChain);
    mockEq.mockReturnValue(mockChain);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("usuario no autenticado: devuelve 401", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: null },
      error: new Error("Not authenticated"),
    });

    const { GET } = await import("./route.ts");

    const response = await GET();
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe("UNAUTHENTICATED");
  });

  it("error de base de datos: devuelve 500 controlado, no éxito", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: "user-1", email: "test@example.com" } },
      error: null,
    });

    mockMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: new Error('relation "profiles" does not exist'),
    });

    const { GET } = await import("./route.ts");

    const response = await GET();
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toBe('relation "profiles" does not exist');
  });

  it("perfil existente: devuelve datos del perfil", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: "user-1", email: "test@example.com", user_metadata: { full_name: "Test User" } } },
      error: null,
    });

    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: "user-1",
        full_name: "Test User",
        avatar_url: null,
        email: "test@example.com",
      },
      error: null,
    });

    const { GET } = await import("./route.ts");

    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.profile.id).toBe("user-1");
    expect(body.profile.fullName).toBe("Test User");
    expect(body.profile.email).toBe("test@example.com");
  });
});
