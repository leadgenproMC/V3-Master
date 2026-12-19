import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

describe("app/api/strategy/[strategyResultId]/select/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("chama getServerContext y valida sesion", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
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
    expect(body.ok).toBe(true);
    expect(body.selection.workspaceId).toBe("ws-1");
    expect(body.selection.userId).toBe("user-1");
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
});
