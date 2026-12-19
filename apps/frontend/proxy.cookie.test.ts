import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockCookieStoreSet = vi.fn();
const mockCookieStoreGetAll = vi.fn(() => []);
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

vi.mock("@/lib/supabase/session", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

function makeRequest(url: string): any {
  const parsed = new URL(url);
  return {
    nextUrl: {
      pathname: parsed.pathname,
    },
    url,
    headers: new Headers(),
    method: "GET",
  };
}

describe("proxy.ts — cookie propagation and session validation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockCookieStoreSet.mockClear();
    mockGetUser.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ruta pública con locale: pasa sin restricciones, no valida sesión", async () => {
    const { proxy } = await import("./proxy.ts");

    const request = makeRequest("http://localhost:3002/es/login");

    const response = await proxy(request);

    expect(mockGetUser).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
  });

  it("ruta pública sin locale: redirige a locale por defecto", async () => {
    const { proxy } = await import("./proxy.ts");

    const request = makeRequest("http://localhost:3002/login");

    const response = await proxy(request);

    expect(mockGetUser).not.toHaveBeenCalled();
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/es/login");
  });

  it("ruta privada con sesión válida: pasa sin redirección", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "u-1", email: "user@test.com" } },
      error: null,
    });

    const { proxy } = await import("./proxy.ts");

    const request = makeRequest("http://localhost:3002/es/workspace");

    const response = await proxy(request);

    expect(mockGetUser).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
  });

  it("ruta privada sin sesión: redirige a login con redirect param", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const { proxy } = await import("./proxy.ts");

    const request = makeRequest("http://localhost:3002/es/dashboard");

    const response = await proxy(request);

    expect(mockGetUser).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/es/login");
    expect(response.headers.get("location")).toContain("redirect=");
  });

  it("ruta privada con getUser error: redirige a login", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new Error("Invalid token"),
    });

    const { proxy } = await import("./proxy.ts");

    const request = makeRequest("http://localhost:3002/es/workspace");

    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/es/login");
  });

  it("ruta API: pasa sin restricciones de proxy (seguridad a nivel de endpoint)", async () => {
    const { proxy } = await import("./proxy.ts");

    const request = makeRequest("http://localhost:3002/api/credits/balance");

    const response = await proxy(request);

    expect(mockGetUser).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
  });
});
