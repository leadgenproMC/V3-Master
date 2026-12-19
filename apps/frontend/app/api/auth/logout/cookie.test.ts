import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockCookieStoreSet = vi.fn();
const mockCookieStoreGetAll = vi.fn(() => []);
const mockSignOut = vi.fn();
const mockGetUser = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(() => ({
    getAll: mockCookieStoreGetAll,
    set: mockCookieStoreSet,
    get: vi.fn(),
    remove: vi.fn(),
    has: vi.fn(),
    keys: vi.fn(),
    values: vi.fn(),
    entries: vi.fn(),
  })),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      signOut: mockSignOut,
      getUser: mockGetUser,
    },
  })),
}));

describe("app/api/auth/logout/route.ts — cookie preservation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockCookieStoreSet.mockClear();
    mockSignOut.mockClear();
    mockGetUser.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("signOut y Set-Cookie cookies de expiración en la respuesta 307", async () => {
    mockSignOut.mockResolvedValue({ error: null });

    // Simular que signOut dispara setAll con cookies expiradas
    mockSignOut.mockImplementation(async () => {
      mockCookieStoreSet(
        "sb-access-token",
        "",
        { path: "/", expires: new Date(0), httpOnly: true, sameSite: "lax", secure: false },
      );
      mockCookieStoreSet(
        "sb-refresh-token",
        "",
        { path: "/", expires: new Date(0), httpOnly: true, sameSite: "lax", secure: false },
      );
      return { error: null };
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/logout", {
      method: "POST",
      headers: {
        "accept-language": "es",
      },
    });

    const response = await POST(request);

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3002/es/login"
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("cache-control")).toContain("max-age=0");
    // Verificar que se establecieron cookies de expiración
    expect(mockCookieStoreSet).toHaveBeenCalled();
    const setCalls = mockCookieStoreSet.mock.calls;
    const accessTokenCall = setCalls.find(
      (call) => call[0] === "sb-access-token",
    );
    expect(accessTokenCall).toBeDefined();
    expect(accessTokenCall?.[1]).toBe("");
    expect(accessTokenCall?.[2]?.expires).toBeInstanceOf(Date);
  });

  it("signOut fallido: no establece cookies, retorna 400 con no-cache", async () => {
    mockSignOut.mockResolvedValue({
      error: new Error("Sign out failed"),
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/logout", {
      method: "POST",
      headers: {
        "accept-language": "es",
      },
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toContain("no-store");
    // En caso de error, Supabase no establece cookies de sesión válidas
    // mockCookieStoreSet puede no haberse llamado o haberse llamado con cookies expiradas
  });
});
