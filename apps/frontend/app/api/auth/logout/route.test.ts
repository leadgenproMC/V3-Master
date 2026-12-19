import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockSignOut = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      signOut: mockSignOut,
    },
  })),
}));

describe("app/api/auth/logout/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("llama supabase.auth.signOut() y redirige a login con headers no-cache", async () => {
    mockSignOut.mockResolvedValue({ error: null });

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
    expect(response.headers.get("pragma")).toBe("no-cache");
    expect(response.headers.get("expires")).toBe("0");
  });

  it("cuando signOut falla: retorna 400 con headers no-cache", async () => {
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
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(body.error).toBe("Sign out failed");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("cuando signOut lanza excepción: retorna 500 con headers no-cache", async () => {
    mockSignOut.mockRejectedValue(new Error("Unexpected error"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/logout", {
      method: "POST",
      headers: {
        "accept-language": "es",
      },
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.ok).toBe(false);
    expect(body.error).toBe("LOGOUT_FAILED");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});
