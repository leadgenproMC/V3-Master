import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockAnalyzeWithAIEngineServer = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/core/ai-engine/server/ai-engine.server", () => {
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
  return {
    analyzeWithAIEngineServer: mockAnalyzeWithAIEngineServer,
    AIEngineError: MockAIEngineError,
  };
});

describe("app/api/ai/analyze/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("usa workspaceId del contexto, ignora workspaceId del body", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: "analisis" });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/ai/analyze", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: "ws-otro",
        capability: "commercial_analysis",
        question: "¿Cómo mejorar la conversión?",
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetServerContext).toHaveBeenCalledTimes(1);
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

    const request = new Request("http://localhost:3002/api/ai/analyze", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: "ws-1",
        capability: "commercial_analysis",
        question: "test",
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("UNAUTHENTICATED");
  });
});
