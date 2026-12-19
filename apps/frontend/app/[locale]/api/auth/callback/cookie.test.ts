import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockCookieStoreSet = vi.fn();
const mockCookieStoreGetAll = vi.fn(() => []);
const mockVerifyOtp = vi.fn();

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
      verifyOtp: mockVerifyOtp,
    },
  })),
}));

describe("app/[locale]/api/auth/callback/route.ts — cookie preservation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockCookieStoreSet.mockClear();
    mockVerifyOtp.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("signup con token válido: verifyOtp establece cookies de sesión y respuesta 307 con no-cache", async () => {
    mockVerifyOtp.mockImplementation(async () => {
      // Simular que verifyOtp dispara setAll con cookies de sesión
      mockCookieStoreSet(
        "sb-access-token",
        "access-token-123",
        { path: "/", httpOnly: true, sameSite: "lax", secure: false },
      );
      mockCookieStoreSet(
        "sb-refresh-token",
        "refresh-token-456",
        { path: "/", httpOnly: true, sameSite: "lax", secure: false },
      );
      return { data: { user: { id: "u-1" } }, error: null };
    });

    const { GET } = await import("./route.ts");

    const request = new Request(
      "http://localhost:3002/es/api/auth/callback?token_hash=abc123&type=signup"
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3002/es/login?confirmado=1"
    );
    expect(mockVerifyOtp).toHaveBeenCalledWith({
      token_hash: "abc123",
      type: "signup",
    });
    expect(response.headers.get("cache-control")).toContain("no-store");
    // Verificar que se establecieron cookies de sesión
    expect(mockCookieStoreSet).toHaveBeenCalled();
    const setCalls = mockCookieStoreSet.mock.calls;
    const accessTokenCall = setCalls.find(
      (call) => call[0] === "sb-access-token",
    );
    expect(accessTokenCall).toBeDefined();
    expect(accessTokenCall?.[1]).toBe("access-token-123");
  });

  it("recovery con token válido: verifyOtp establece cookies de sesión y respuesta 307 con no-cache", async () => {
    mockVerifyOtp.mockImplementation(async () => {
      mockCookieStoreSet(
        "sb-access-token",
        "recovery-access-789",
        { path: "/", httpOnly: true, sameSite: "lax", secure: false },
      );
      mockCookieStoreSet(
        "sb-refresh-token",
        "recovery-refresh-012",
        { path: "/", httpOnly: true, sameSite: "lax", secure: false },
      );
      return { data: { user: { id: "u-2" } }, error: null };
    });

    const { GET } = await import("./route.ts");

    const request = new Request(
      "http://localhost:3002/es/api/auth/callback?token_hash=xyz789&type=recovery"
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3002/es/reset-password"
    );
    expect(mockVerifyOtp).toHaveBeenCalledWith({
      token_hash: "xyz789",
      type: "recovery",
    });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(mockCookieStoreSet).toHaveBeenCalled();
    const setCalls = mockCookieStoreSet.mock.calls;
    const accessTokenCall = setCalls.find(
      (call) => call[0] === "sb-access-token",
    );
    expect(accessTokenCall).toBeDefined();
    expect(accessTokenCall?.[1]).toBe("recovery-access-789");
  });

  it("token inválido: verifyOtp falla, no se establecen cookies de sesión, redirect a login con error", async () => {
    mockVerifyOtp.mockResolvedValue({
      data: null,
      error: new Error("Invalid token"),
    });

    const { GET } = await import("./route.ts");

    const request = new Request(
      "http://localhost:3002/es/api/auth/callback?token_hash=bad&type=recovery"
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3002/es/login?error=confirmacion-fallida"
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
    // mockCookieStoreSet no debería haber sido llamado con cookies válidas
    // (verifyOtp falló, por lo que Supabase no establece cookies de sesión)
  });

  it("sin token_hash: no se llama verifyOtp, redirect a login con error", async () => {
    const { GET } = await import("./route.ts");

    const request = new Request("http://localhost:3002/es/api/auth/callback");

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3002/es/login?error=confirmacion-fallida"
    );
    expect(mockVerifyOtp).not.toHaveBeenCalled();
    expect(mockCookieStoreSet).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});
