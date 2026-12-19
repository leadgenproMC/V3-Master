import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockGetLeadApplication = vi.fn();
const mockAnalyzeWithAIEngineServer = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/features/lead-finder/application/get-lead.application", () => ({
  getLeadApplication: mockGetLeadApplication,
}));

vi.mock("@/core/ai-engine/server/ai-engine.server", () => ({
  analyzeWithAIEngineServer: mockAnalyzeWithAIEngineServer,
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
});
