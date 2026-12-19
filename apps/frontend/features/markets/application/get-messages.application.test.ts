import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetConversationMessages = vi.fn();

vi.mock("../repositories/conversation.repository", () => ({
  getConversationMessages: mockGetConversationMessages,
}));

describe("features/markets/application/get-messages.application.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("pasa conversationId, userId y workspaceId a getConversationMessages", async () => {
    mockGetConversationMessages.mockResolvedValue([]);

    const { getMessagesApplication } = await import("./get-messages.application");

    const result = await getMessagesApplication("conv-1", "user-1", "ws-1");

    expect(mockGetConversationMessages).toHaveBeenCalledWith("conv-1", "user-1", "ws-1");
    expect(result).toEqual([]);
  });
});
