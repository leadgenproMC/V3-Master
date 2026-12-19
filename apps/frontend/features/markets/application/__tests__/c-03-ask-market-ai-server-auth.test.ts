import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/core/auth/server/get-user", () => ({
  getUser: vi.fn(),
}));
vi.mock("@/core/ai-engine/server/ai-engine.server", () => ({
  analyzeWithAIEngineServer: vi.fn(),
}));

import { askMarketAI } from "../../services/ask-market-ai.service";
import { getUser } from "@/core/auth/server/get-user";
import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";

const mockedGetUser = vi.mocked(getUser);
const mockedAnalyzeWithAIEngineServer = vi.mocked(analyzeWithAIEngineServer);

const baseInput = {
  workspace_id: "ws-1",
  user_id: "user-atacante",
  conversation_id: "conv-1",
  question: "¿Cómo está el mercado de software?",
  context_research_ids: [],
};

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("C-03: askMarketAI deriva identidad del servidor", () => {
  it("rechaza cuando no hay sesión de usuario autenticada", async () => {
    mockedGetUser.mockResolvedValue(null);

    await expect(askMarketAI(baseInput)).rejects.toThrow("UNAUTHENTICATED");

    expect(mockedAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("usa el userId del servidor, no el proporcionado por el llamante", async () => {
    mockedGetUser.mockResolvedValue({ id: "user-autenticado" } as any);
    mockedAnalyzeWithAIEngineServer.mockResolvedValue({ result: { answer: "Respuesta", sources: [] } } as any);

    await askMarketAI(baseInput);

    // analyzeWithAIEngineServer recibe owner_id del servidor, no del llamante
    expect(mockedAnalyzeWithAIEngineServer).toHaveBeenCalledWith(
      expect.objectContaining({
        workspace_id: "ws-1",
        owner_id: "user-autenticado",
        capability: "market_conversation",
      })
    );
  });

  it("no llama al AI Engine cuando no hay sesión de usuario", async () => {
    mockedGetUser.mockResolvedValue(null);

    await expect(askMarketAI(baseInput)).rejects.toThrow("UNAUTHENTICATED");

    expect(mockedAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });
});
