import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ZodError } from "zod";

const mockGetServerContext = vi.fn();
const mockAnalyzeWithAIEngineServer = vi.fn();
const mockGetProspectWorkspaceService = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/core/ai-engine/server/ai-engine.server", () => ({
  analyzeWithAIEngineServer: mockAnalyzeWithAIEngineServer,
}));

vi.mock("@/features/prospect-workspace/services/get-prospect-workspace.service", () => ({
  getProspectWorkspaceService: mockGetProspectWorkspaceService,
}));

vi.mock("@/core/ai-engine/contracts/strategy.contract", () => ({
  engineStrategyResultSchema: {
    parse: vi.fn(),
  },
}));

import { engineStrategyResultSchema } from "@/core/ai-engine/contracts/strategy.contract";

const mockEngineStrategyResultSchema = vi.mocked(engineStrategyResultSchema);

const VALID_STRATEGY_RESULT: {
  options: Array<{
    id: string;
    channel: "email" | "whatsapp" | "social";
    objective: string;
    rationale: string;
    claim_refs: string[];
    reasoning_refs: string[];
    proposed_next_action: string;
    value_proposition: string;
  }>;
  next_questions: string[];
  unknowns: string[];
} = {
  options: [{
    id: "o1",
    channel: "email",
    objective: "obj",
    rationale: "raz",
    claim_refs: [],
    reasoning_refs: [],
    proposed_next_action: "accion",
    value_proposition: "vp",
  }],
  next_questions: [],
  unknowns: [],
};

describe("app/api/strategy/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generación correcta: getServerContext recibe workspaceId, no prospectWorkspaceId", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetProspectWorkspaceService.mockResolvedValue({
      id: "ws-1",
      prospectId: "lead-1",
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
      prospect: {
        id: "lead-1",
        companyName: "Acme",
        niche: "tech",
        location: "Madrid",
        website: null,
        email: null,
        phone: null,
        qualification: null,
        status: null,
      },
    });
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: VALID_STRATEGY_RESULT });
    mockEngineStrategyResultSchema.parse.mockReturnValue(VALID_STRATEGY_RESULT);

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetServerContext).toHaveBeenCalledWith("ws-1");
    expect(mockGetServerContext).not.toHaveBeenCalledWith("lead-1");
    expect(mockGetProspectWorkspaceService).toHaveBeenCalledWith("ws-1", "lead-1", "user-1");
    expect(mockAnalyzeWithAIEngineServer).toHaveBeenCalledWith(
      expect.objectContaining({
        workspace_id: "ws-1",
      }),
    );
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
    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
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
    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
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
    mockGetProspectWorkspaceService.mockRejectedValue(new Error("PROSPECT_NOT_FOUND_FOR_WORKSPACE"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("PROSPECT_NOT_FOUND_FOR_WORKSPACE");
    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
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
    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("WORKSPACE_ACCESS_DENIED: 404", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetProspectWorkspaceService.mockRejectedValue(new Error("WORKSPACE_ACCESS_DENIED"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("WORKSPACE_ACCESS_DENIED");
    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("PGRST116 al consultar relacion inexistente: 404", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    const pgrst116Error = new Error("PGRST116: no rows returned");
    (pgrst116Error as { code?: string }).code = "PGRST116";
    mockGetProspectWorkspaceService.mockRejectedValue(pgrst116Error);

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("STRATEGY_GENERATION_FAILED");
    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("AI Engine no se invoca ante fallo de autenticacion", async () => {
    mockGetServerContext.mockRejectedValue(new Error("UNAUTHENTICATED"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    await POST(request);

    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("AI Engine no se invoca ante fallo de pertenencia WORKSPACE_ACCESS_DENIED", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetProspectWorkspaceService.mockRejectedValue(new Error("WORKSPACE_ACCESS_DENIED"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    await POST(request);

    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("AI Engine no se invoca ante fallo de pertenencia PROSPECT_NOT_FOUND_FOR_WORKSPACE", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetProspectWorkspaceService.mockRejectedValue(new Error("PROSPECT_NOT_FOUND_FOR_WORKSPACE"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    await POST(request);

    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("ZodError de engineStrategyResultSchema: HTTP 502 con AI_VALIDATION_FAILED", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetProspectWorkspaceService.mockResolvedValue({
      id: "ws-1",
      prospectId: "lead-1",
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
      prospect: {
        id: "lead-1",
        companyName: "Acme",
        niche: "tech",
        location: "Madrid",
        website: null,
        email: null,
        phone: null,
        qualification: null,
        status: null,
      },
    });
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: { options: [] } });
    mockEngineStrategyResultSchema.parse.mockImplementation(() => {
      throw new ZodError([]);
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.ok).toBe(false);
    expect(body.error).toBe("AI_VALIDATION_FAILED");
    expect(mockEngineStrategyResultSchema.parse).toHaveBeenCalledTimes(1);
  });

  it("Error no-Zod conserva tratamiento anterior (500 STRATEGY_GENERATION_FAILED)", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetProspectWorkspaceService.mockResolvedValue({
      id: "ws-1",
      prospectId: "lead-1",
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
      prospect: {
        id: "lead-1",
        companyName: "Acme",
        niche: "tech",
        location: "Madrid",
        website: null,
        email: null,
        phone: null,
        qualification: null,
        status: null,
      },
    });
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: VALID_STRATEGY_RESULT });
    mockEngineStrategyResultSchema.parse.mockImplementation(() => {
      throw new Error("ERROR_INTERNO_INESPERADO");
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy", {
      method: "POST",
      body: JSON.stringify({ workspaceId: "ws-1", prospectWorkspaceId: "lead-1" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("STRATEGY_GENERATION_FAILED");
    expect(mockEngineStrategyResultSchema.parse).toHaveBeenCalledTimes(1);
  });
});
