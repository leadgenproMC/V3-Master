import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockGetMessagesApplication = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/features/markets/application/get-messages.application", () => ({
  getMessagesApplication: mockGetMessagesApplication,
}));

describe("app/api/markets/conversations/[conversationId]/messages/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("chama getServerContext y pasa workspaceId y userId a getMessagesApplication", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetMessagesApplication.mockResolvedValue([]);

    const { GET } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/markets/conversations/conv-1/messages");

    const params = Promise.resolve({ conversationId: "conv-1" });
    const response = await GET(request, { params });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetServerContext).toHaveBeenCalledTimes(1);
    expect(mockGetMessagesApplication).toHaveBeenCalledWith(
      "conv-1",
      "user-1",
      "ws-1",
    );
    expect(body.ok).toBe(true);
  });

  it("sin sesion: retorna 401", async () => {
    mockGetServerContext.mockRejectedValue(new Error("UNAUTHENTICATED"));

    const { GET } = await import("./route.ts");

    const request = new Request("http://localhost:3002/api/markets/conversations/conv-1/messages");

    const params = Promise.resolve({ conversationId: "conv-1" });
    const response = await GET(request, { params });
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("UNAUTHENTICATED");
  });
});
