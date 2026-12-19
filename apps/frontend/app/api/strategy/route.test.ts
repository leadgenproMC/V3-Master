import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockAnalyzeWithAIEngineServer = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/core/ai-engine/server/ai-engine.server", () => ({
  analyzeWithAIEngineServer: mockAnalyzeWithAIEngineServer,
}));

describe("app/api/strategy/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("chama getServerContext(prospectWorkspaceId) y valida membresia", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: "estrategia" });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ prospectWorkspaceId: "ws-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetServerContext).toHaveBeenCalledWith("ws-1");
    expect(mockAnalyzeWithAIEngineServer).toHaveBeenCalledWith(
      expect.objectContaining({
        workspace_id: "ws-1",
      }),
    );
    expect(body.ok).toBe(true);
  });

  it("sin sesion: retorna 401", async () => {
    mockGetServerContext.mockRejectedValue(new Error("UNAUTHENTICATED"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ prospectWorkspaceId: "ws-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("UNAUTHENTICATED");
  });

  it("prospectWorkspaceId faltante: 400", async () => {
    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({}),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("WORKSPACE_ID_REQUIRED");
  });
});
