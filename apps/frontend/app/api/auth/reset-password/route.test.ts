import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockResetPasswordForEmail = vi.fn();
const mockAuthGetUser = vi.fn();
const mockCookies = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      resetPasswordForEmail: mockResetPasswordForEmail,
      getUser: mockAuthGetUser,
    },
    cookies: mockCookies,
  })),
}));

vi.mock("next/headers", () => ({
  cookies: mockCookies,
}));

describe("app/api/auth/reset-password/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("devuelve 200 y mensaje genérico para correo válido", async () => {
    mockResetPasswordForEmail.mockResolvedValue({ data: null, error: null });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ email: "usuario@ejemplo.com", locale: "es" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.message).toContain("Si el correo existe");
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
      "usuario@ejemplo.com",
      expect.objectContaining({
        redirectTo: "http://localhost:3002/es/api/auth/callback?flow=recovery",
      })
    );
  });

  it("devuelve 400 para correo inválido", async () => {
    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ email: "no-es-un-email", locale: "es" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("Email inválido");
    expect(mockResetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("devuelve 400 cuando falta el correo", async () => {
    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ locale: "es" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("Email inválido");
  });

  it("oculta errores internos y devuelve mensaje genérico", async () => {
    mockResetPasswordForEmail.mockRejectedValue(new Error("Supabase error"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ email: "usuario@ejemplo.com", locale: "es" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.message).toContain("Si el correo existe");
    expect(body.error).toBeUndefined();
  });

  it("no revela si el correo está registrado", async () => {
    mockResetPasswordForEmail.mockResolvedValue({ data: null, error: null });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ email: "no-existe@ejemplo.com", locale: "es" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.message).toContain("Si el correo existe");
    expect(body.error).toBeUndefined();
  });
});
