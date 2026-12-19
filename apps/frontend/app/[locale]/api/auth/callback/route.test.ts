import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
const mockVerifyOtp = vi.fn();
const mockExchangeCodeForSession = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      verifyOtp: mockVerifyOtp,
      exchangeCodeForSession: mockExchangeCodeForSession,
    },
  })),
}));
describe("app/[locale]/api/auth/callback/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("recovery PKCE: intercambia code y redirige a reset-password", async () => {
    mockExchangeCodeForSession.mockResolvedValue({
      data: { user: { id: "u-1" } },
      error: null,
    });
    const { GET } = await import("./route.ts");
    const request = new Request(
      "http://localhost:3002/es/api/auth/callback?code=pkce-code&flow=recovery"
    );
    const response = await GET(request);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3002/es/reset-password"
    );
    expect(mockExchangeCodeForSession).toHaveBeenCalledWith("pkce-code");
    expect(mockVerifyOtp).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("recovery PKCE inválido: redirige a login con error", async () => {
    mockExchangeCodeForSession.mockResolvedValue({
      data: null,
      error: new Error("Invalid code"),
    });
    const { GET } = await import("./route.ts");
    const request = new Request(
      "http://localhost:3002/es/api/auth/callback?code=invalid&flow=recovery"
    );
    const response = await GET(request);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3002/es/login?error=confirmacion-fallida"
    );
  });
  it("signup con token válido: redirige a login con confirmado=1", async () => {
    mockVerifyOtp.mockResolvedValue({
      data: { user: { id: "u-1" } },
      error: null,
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
    expect(response.headers.get("pragma")).toBe("no-cache");
    expect(response.headers.get("expires")).toBe("0");
  });
  it("recovery con token_hash válido: redirige a reset-password", async () => {
    mockVerifyOtp.mockResolvedValue({
      data: { user: { id: "u-1" } },
      error: null,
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
  });
  it("sin credenciales: redirige a login con error", async () => {
    const { GET } = await import("./route.ts");
    const request = new Request(
      "http://localhost:3002/es/api/auth/callback"
    );
    const response = await GET(request);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3002/es/login?error=confirmacion-fallida"
    );
    expect(mockVerifyOtp).not.toHaveBeenCalled();
    expect(mockExchangeCodeForSession).not.toHaveBeenCalled();
  });
});