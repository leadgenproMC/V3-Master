import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockExecuteStrategyApplication = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/features/strategy-ai/application/execute-strategy.application", () => ({
  executeStrategyApplication: mockExecuteStrategyApplication,
}));

const VALID_STRATEGY_RESULT = {
  id: "r1",
  workspaceId: "ws-1",
  prospectWorkspaceId: "lead-1",
  leadId: "lead-1",
  options: [{
    id: "o1",
    strategyResultId: "r1",
    channel: "email",
    objective: "obj",
    rationale: "raz",
    claimRefs: [],
    reasoningRefs: [],
    proposedNextAction: "accion",
    valueProposition: "vp",
    createdAt: "2026-01-01T00:00:00Z",
  }],
  nextQuestions: [],
  unknowns: [],
  createdAt: "2026-01-01T00:00:00Z",
};

describe("app/api/strategy/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generación correcta: delega en executeStrategyApplication y devuelve resultado persistido", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockExecuteStrategyApplication.mockResolvedValue(VALID_STRATEGY_RESULT);

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetServerContext).toHaveBeenCalledWith("ws-1");
    expect(mockExecuteStrategyApplication).toHaveBeenCalledWith({
      workspaceId: "ws-1",
      prospectWorkspaceId: "lead-1",
      userId: "user-1",
      userInput: undefined,
    });
    expect(body.ok).toBe(true);
    expect(body.strategyResult).toEqual(VALID_STRATEGY_RESULT);
  });

  it("generación con userInput lo reenvía al servicio de aplicación", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockExecuteStrategyApplication.mockResolvedValue(VALID_STRATEGY_RESULT);

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: "ws-1",
        prospectWorkspaceId: "lead-1",
        userInput: "enfoque en precio",
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockExecuteStrategyApplication).toHaveBeenCalledWith({
      workspaceId: "ws-1",
      prospectWorkspaceId: "lead-1",
      userId: "user-1",
      userInput: "enfoque en precio",
    });
    expect(body.ok).toBe(true);
  });

  it("workspaceId faltante: 400", async () => {
    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(mockGetServerContext).not.toHaveBeenCalled();
    expect(mockExecuteStrategyApplication).not.toHaveBeenCalled();
    expect(body.error).toBe("WORKSPACE_ID_AND_PROSPECT_WORKSPACE_ID_REQUIRED");
  });

  it("prospectWorkspaceId faltante: 400", async () => {
    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(mockGetServerContext).not.toHaveBeenCalled();
    expect(mockExecuteStrategyApplication).not.toHaveBeenCalled();
    expect(body.error).toBe("WORKSPACE_ID_AND_PROSPECT_WORKSPACE_ID_REQUIRED");
  });

  it("sin sesion: retorna 401", async () => {
    mockGetServerContext.mockRejectedValue(new Error("UNAUTHENTICATED"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("UNAUTHENTICATED");
  });

  it("relacion de prospecto inexistente: 404", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockExecuteStrategyApplication.mockRejectedValue(new Error("PROSPECT_NOT_FOUND_FOR_WORKSPACE"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("PROSPECT_NOT_FOUND_FOR_WORKSPACE");
    expect(mockExecuteStrategyApplication).toHaveBeenCalled();
  });

  it("workspace no encontrado: 404", async () => {
    mockGetServerContext.mockRejectedValue(new Error("WORKSPACE_NOT_FOUND"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("WORKSPACE_NOT_FOUND");
  });

  it("WORKSPACE_ACCESS_DENIED: 404", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockExecuteStrategyApplication.mockRejectedValue(new Error("WORKSPACE_ACCESS_DENIED"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("WORKSPACE_ACCESS_DENIED");
  });

  it("error interno: 500 STRATEGY_GENERATION_FAILED", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockExecuteStrategyApplication.mockRejectedValue(new Error("ERROR_INTERNO_INESPERADO"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("STRATEGY_GENERATION_FAILED");
  });
});
