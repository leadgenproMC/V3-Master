import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockGetLeadApplication = vi.fn();
const mockAnalyzeWithAIEngineServer = vi.fn();

class MockAIEngineError extends Error {
  public readonly code: string;
  public readonly status: number;
  constructor(code: string, status: number, message?: string) {
    super(message || code);
    this.code = code;
    this.status = status;
    this.name = "AIEngineError";
  }
}

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/features/lead-finder/application/get-lead.application", () => ({
  getLeadApplication: mockGetLeadApplication,
}));

vi.mock("@/core/ai-engine/server/ai-engine.server", () => ({
  analyzeWithAIEngineServer: mockAnalyzeWithAIEngineServer,
  AIEngineError: MockAIEngineError,
}));

describe("app/api/leads/[leadId]/intelligence/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("usa workspaceId del contexto, no del body", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetLeadApplication.mockResolvedValue({
      companyName: "Acme",
      location: "Madrid",
      website: "https://acme.com",
      email: "test@acme.com",
      phone: "+34 600 000 000",
      status: "qualified",
      qualification: "high",
    });
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: "inteligencia" });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/leads/lead-1/intelligence", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-otro", leadId: "lead-1" }),
    });

    const params = Promise.resolve({ leadId: "lead-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetServerContext).toHaveBeenCalledTimes(1);
    expect(mockGetLeadApplication).toHaveBeenCalledWith({
      workspaceId: "ws-1",
      leadId: "lead-1",
      userId: "user-1",
    });
    expect(mockAnalyzeWithAIEngineServer).toHaveBeenCalledWith(
      expect.objectContaining({
        workspace_id: "ws-1",
        owner_id: "ws-1",
      }),
    );
    expect(body.ok).toBe(true);
  });

  it("sin sesion: retorna 401", async () => {
    mockGetServerContext.mockRejectedValue(new Error("UNAUTHENTICATED"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/leads/lead-1/intelligence", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", leadId: "lead-1" }),
    });

    const params = Promise.resolve({ leadId: "lead-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("UNAUTHENTICATED");
  });

  it("AIEngineError AI_PROVIDER_INVALID_RESPONSE: retorna 502 con el codigo original", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetLeadApplication.mockResolvedValue({
      companyName: "Acme",
      location: "Madrid",
      website: "https://acme.com",
      email: "test@acme.com",
      phone: "+34 600 000 000",
      status: "qualified",
      qualification: "high",
    });
    mockAnalyzeWithAIEngineServer.mockRejectedValue(
      new MockAIEngineError("AI_PROVIDER_INVALID_RESPONSE", 502)
    );

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/leads/lead-1/intelligence", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", leadId: "lead-1" }),
    });

    const params = Promise.resolve({ leadId: "lead-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toBe("AI_PROVIDER_INVALID_RESPONSE");
    expect(body.ok).toBe(false);
  });

  it("error desconocido: retorna 500 con LEAD_INTELLIGENCE_FAILED", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetLeadApplication.mockResolvedValue({
      companyName: "Acme",
      location: "Madrid",
      website: "https://acme.com",
      email: "test@acme.com",
      phone: "+34 600 000 000",
      status: "qualified",
      qualification: "high",
    });
    mockAnalyzeWithAIEngineServer.mockRejectedValue(new Error("UNEXPECTED_ERROR"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/leads/lead-1/intelligence", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", leadId: "lead-1" }),
    });

    const params = Promise.resolve({ leadId: "lead-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("LEAD_INTELLIGENCE_FAILED");
    expect(body.ok).toBe(false);
  });
});
