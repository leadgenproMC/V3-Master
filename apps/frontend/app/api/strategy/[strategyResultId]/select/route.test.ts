import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockSelectStrategyOptionApplication = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/features/strategy-ai/application/select-strategy-option.application", () => ({
  selectStrategyOptionApplication: mockSelectStrategyOptionApplication,
}));

describe("app/api/strategy/[strategyResultId]/select/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("selección válida: delega en selectStrategyOptionApplication y devuelve selección persistida", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockSelectStrategyOptionApplication.mockResolvedValue({
      strategyResultId: "result-1",
      strategyOptionId: "opt-1",
      selectedAt: "2026-01-01T00:00:00Z",
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy/result-1/select", {
      method: "POST",
      body: JSON.stringify({ strategyOptionId: "opt-1" }),
    });

    const params = Promise.resolve({ strategyResultId: "result-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetServerContext).toHaveBeenCalledTimes(1);
    expect(mockSelectStrategyOptionApplication).toHaveBeenCalledWith({
      workspaceId: "ws-1",
      userId: "user-1",
      strategyResultId: "result-1",
      strategyOptionId: "opt-1",
    });
    expect(body.ok).toBe(true);
    expect(body.selection.strategyResultId).toBe("result-1");
    expect(body.selection.strategyOptionId).toBe("opt-1");
  });

  it("sin sesion: retorna 401", async () => {
    mockGetServerContext.mockRejectedValue(new Error("UNAUTHENTICATED"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy/result-1/select", {
      method: "POST",
      body: JSON.stringify({ strategyOptionId: "opt-1" }),
    });

    const params = Promise.resolve({ strategyResultId: "result-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("UNAUTHENTICATED");
  });

  it("strategyResultId invalido: 400", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy/not-a-uuid/select", {
      method: "POST",
      body: JSON.stringify({ strategyOptionId: "opt-1" }),
    });

    const params = Promise.resolve({ strategyResultId: "not-a-uuid" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("STRATEGY_RESULT_ID_INVALID");
    expect(mockSelectStrategyOptionApplication).not.toHaveBeenCalled();
  });

  it("strategyOptionId invalido: 400", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy/result-1/select", {
      method: "POST",
      body: JSON.stringify({ strategyOptionId: "not-a-uuid" }),
    });

    const params = Promise.resolve({ strategyResultId: "result-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("STRATEGY_OPTION_ID_INVALID");
    expect(mockSelectStrategyOptionApplication).not.toHaveBeenCalled();
  });

  it("resultado inexistente: 404", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockSelectStrategyOptionApplication.mockRejectedValue(new Error("STRATEGY_RESULT_NOT_FOUND"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy/result-1/select", {
      method: "POST",
      body: JSON.stringify({ strategyOptionId: "opt-1" }),
    });

    const params = Promise.resolve({ strategyResultId: "result-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("STRATEGY_RESULT_NOT_FOUND");
  });

  it("opcion no pertenece al resultado: 404", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockSelectStrategyOptionApplication.mockRejectedValue(new Error("STRATEGY_OPTION_NOT_FOUND"));

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/strategy/result-1/select", {
      method: "POST",
      body: JSON.stringify({ strategyOptionId: "opt-999" }),
    });

    const params = Promise.resolve({ strategyResultId: "result-1" });
    const response = await POST(request, { params });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("STRATEGY_OPTION_NOT_FOUND");
  });
});
