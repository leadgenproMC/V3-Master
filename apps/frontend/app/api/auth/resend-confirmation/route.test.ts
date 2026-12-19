import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockResend = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      resend: mockResend,
    },
  })),
}));

describe("app/api/auth/resend-confirmation/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("devuelve mensaje genérico sin exponer error crudo de Supabase", async () => {
    mockResend.mockResolvedValue({
      data: null,
      error: new Error("Email not found in our records"),
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/resend-confirmation", {
      method: "POST",
      body: JSON.stringify({ email: "no-existe@ejemplo.com" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("No se pudo reenviar el email de confirmación.");
    expect(body.error).not.toContain("Email not found");
    expect(body.error).not.toContain("records");
  });

  it("devuelve 200 cuando el reenvío tiene éxito", async () => {
    mockResend.mockResolvedValue({ data: null, error: null });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/resend-confirmation", {
      method: "POST",
      body: JSON.stringify({ email: "usuario@ejemplo.com" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.message).toBe("Email de confirmación reenviado");
  });

  it("devuelve 400 cuando falta el email", async () => {
    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/auth/resend-confirmation", {
      method: "POST",
      body: JSON.stringify({}),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("Email inválido");
  });
});
