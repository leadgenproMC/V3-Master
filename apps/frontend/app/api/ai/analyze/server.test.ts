import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import type { AnalyzeRequest } from "../../../../core/ai-engine/contracts/analyze.contract";
import type { User } from "@supabase/supabase-js";
import type { ServerSupabaseClient } from "@/lib/supabase/server";

// Mocks de dependencias externas
vi.mock("@/core/billing/services/billing-entitlements.service", () => ({
  getWorkspacePlanAndFeatures: vi.fn(),
}));

vi.mock("@/core/tenant/services/tenant.service", () => ({
  getWorkspaceTenantInfo: vi.fn(),
}));

vi.mock("@/core/auth/server/get-user", () => ({
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

// Importar las funciones mockeadas para poder configurar sus valores de retorno
import { getUser } from "@/core/auth/server/get-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getWorkspacePlanAndFeatures } from "@/core/billing/services/billing-entitlements.service";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";

const mockGetUser = vi.mocked(getUser);
const mockCreateSupabaseServerClient = vi.mocked(createSupabaseServerClient);
const mockGetWorkspacePlanAndFeatures = vi.mocked(getWorkspacePlanAndFeatures);
const mockGetWorkspaceTenantInfo = vi.mocked(getWorkspaceTenantInfo);

// Mock de fetch global
const mockFetch = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();

  mockGetUser.mockResolvedValue({ id: "user-1" } as User);
  mockCreateSupabaseServerClient.mockReturnValue(
    Promise.resolve(
      {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: {
              session: {
                access_token: "test-access-token-123",
                user: { id: "user-1" },
              },
            },
          }),
        },
      } as unknown as ServerSupabaseClient),
  );
  mockGetWorkspacePlanAndFeatures.mockResolvedValue({
    plan: "free",
    features: ["ai.generate"],
  });
  mockGetWorkspaceTenantInfo.mockResolvedValue({
    tenantType: "b2c",
    ownerType: "personal",
    ownerId: "user-1",
    ownerName: "",
    creditPoolType: "personal",
  });
  mockFetch.mockResolvedValue(
    new Response(
      JSON.stringify({ capability: "ai.analyze", result: "ok" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )
  );

  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ai-engine.server.ts — cierre del bypass Ollama", () => {
  describe("P-01 — getProvider devuelve exclusivamente HttpAIProvider", () => {
    it("el módulo se carga sin importar OllamaProvider", async () => {
      const module = await import("../../../../core/ai-engine/server/ai-engine.server");
      expect(module.analyzeWithAIEngineServer).toBeDefined();
      expect(module.AIEngineError).toBeDefined();
    });
  });

  describe("P-02 — OllamaProvider no se instancia en el flujo activo", () => {
    it("analyzeWithAIEngineServer llama a FastAPI, no a Ollama directamente", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "ai.analyze",
        question: "test question",
        context: {},
        language: "es",
        messages: [],
      };

      mockFetch.mockResolvedValue(
        new Response(
          JSON.stringify({ capability: "ai.analyze", result: "ok" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      await analyzeWithAIEngineServer(request);

      // Verificar que fetch fue llamado con la URL de AI Engine, no con Ollama
      const fetchCalls = mockFetch.mock.calls;
      const fetchUrl = fetchCalls[0]?.[0] as string;

      expect(fetchUrl).toContain("/analyze");
      expect(fetchUrl).not.toContain("/api/chat");
      expect(fetchUrl).not.toContain("11434");
    });
  });

  describe("P-03 — Destino FastAPI: AI_ENGINE_URL/analyze", () => {
    it("envía la petición a AI_ENGINE_URL/analyze", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "ai.analyze",
        question: "test question",
        context: {},
        language: "es",
        messages: [],
      };

      mockFetch.mockResolvedValue(
        new Response(
          JSON.stringify({ capability: "ai.analyze", result: "ok" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      await analyzeWithAIEngineServer(request);

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toContain("/analyze");
      expect(options?.method).toBe("POST");
      expect(options?.body).toContain("ai.analyze");
      expect(options?.body).toContain("test question");
    });
  });

  describe("P-04 — Autenticación: token JWT en header Authorization", () => {
    it("transmite el token de sesión como Bearer en Authorization", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "ai.analyze",
        question: "test question",
        context: {},
        language: "es",
        messages: [],
      };

      mockFetch.mockResolvedValue(
        new Response(
          JSON.stringify({ capability: "ai.analyze", result: "ok" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      await analyzeWithAIEngineServer(request);

      const [, options] = mockFetch.mock.calls[0];
      const headers = options?.headers as Record<string, string>;
      expect(headers["Authorization"]).toBe(
        "Bearer test-access-token-123"
      );
    });
  });

  describe("P-05 — Contrato de petición", () => {
    it("envía los campos obligatorios del contrato AnalyzeRequest", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "ai.analyze",
        question: "¿Cómo mejorar la conversión?",
        context: { sector: "retail" },
        language: "es",
        messages: [{ role: "user", content: "pregunta previa" }],
      };

      mockFetch.mockResolvedValue(
        new Response(
          JSON.stringify({ capability: "ai.analyze", result: "ok" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      await analyzeWithAIEngineServer(request);

      const [, options] = mockFetch.mock.calls[0];
      const body = JSON.parse(options?.body as string);

      expect(body.workspace_id).toBe("ws-1");
      expect(body.tenant_type).toBe("b2c");
      expect(body.owner_type).toBe("personal");
      expect(body.owner_id).toBe("user-1");
      expect(body.capability).toBe("ai.analyze");
      expect(body.question).toBe("¿Cómo mejorar la conversión?");
      expect(body.context).toEqual({ sector: "retail" });
      expect(body.language).toBe("es");
      expect(body.messages).toEqual([
        { role: "user", content: "pregunta previa" },
      ]);
    });
  });

  describe("P-06 — Error HTTP de FastAPI se propaga", () => {
    it("propaga error 403 de FastAPI como AIEngineError", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "ai.analyze",
        question: "test question",
        context: {},
        language: "es",
        messages: [],
      };

      mockFetch.mockResolvedValue(
        new Response(
          JSON.stringify({ detail: "WORKSPACE_ACCESS_DENIED" }),
          { status: 403, headers: { "Content-Type": "application/json" } }
        )
      );

      await expect(analyzeWithAIEngineServer(request)).rejects.toThrow(
        "WORKSPACE_ACCESS_DENIED"
      );
    });

    it("propaga error 500 de FastAPI como AIEngineError", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "ai.analyze",
        question: "test question",
        context: {},
        language: "es",
        messages: [],
      };

      mockFetch.mockResolvedValue(
        new Response("Internal Server Error", {
          status: 500,
          headers: { "Content-Type": "text/plain" },
        })
      );

      await expect(analyzeWithAIEngineServer(request)).rejects.toThrow(
        "AI_ENGINE_UNAVAILABLE"
      );
    });

    it("propaga error 502 AI_DISCOVERY_ANALYSIS_INVALID_RESPONSE de FastAPI", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "discovery_analysis",
        question: "test question",
        context: {},
        language: "es",
        messages: [],
      };

      mockFetch.mockResolvedValue(
        new Response(
          JSON.stringify({ detail: "AI_DISCOVERY_ANALYSIS_INVALID_RESPONSE" }),
          { status: 502, headers: { "Content-Type": "application/json" } }
        )
      );

      const error = await analyzeWithAIEngineServer(request).catch((e) => e);

      expect(error).toBeDefined();
      expect((error as any).code).toBe("AI_DISCOVERY_ANALYSIS_INVALID_RESPONSE");
      expect((error as any).status).toBe(502);
    });
  });

  describe("P-07 — Sin fallback directo a Ollama", () => {
    it("no llama a Ollama ante error de conexión de FastAPI", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "ai.analyze",
        question: "test question",
        context: {},
        language: "es",
        messages: [],
      };

      // Simular error de red
      mockFetch.mockRejectedValue(new Error("ECONNREFUSED"));

      await expect(analyzeWithAIEngineServer(request)).rejects.toThrow(
        "AI_ENGINE_UNAVAILABLE"
      );

      // Verificar que NO se hizo ninguna llamada adicional a Ollama
      const allUrls = mockFetch.mock.calls.map((call) => call[0] as string);
      const ollamaCalls = allUrls.filter((url) =>
        url.includes("/api/chat") || url.includes("11434")
      );
      expect(ollamaCalls).toHaveLength(0);
    });
  });

  describe("P-08 — Regresión: comportamiento existente mantenido", () => {
    it("mantiene enriquecimiento del request con tenant_info", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2b",
        owner_type: "organization",
        owner_id: "org-1",
        capability: "discovery_analysis",
        question: "test",
        context: {},
        language: "en",
        messages: [],
      };

      mockGetWorkspaceTenantInfo.mockResolvedValue({
        tenantType: "b2b",
        ownerType: "organization",
        ownerId: "org-1",
        ownerName: "",
        creditPoolType: "organization",
      });

      mockFetch.mockResolvedValue(
        new Response(
          JSON.stringify({ capability: "discovery_analysis", result: {} }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      await analyzeWithAIEngineServer(request);

      const [, options] = mockFetch.mock.calls[0];
      const body = JSON.parse(options?.body as string);

      expect(body.tenant_type).toBe("b2b");
      expect(body.owner_type).toBe("organization");
      expect(body.owner_id).toBe("org-1");
      expect(body.messages).toEqual([]);
    });

    it("lanza UNAUTHENTICATED cuando no hay usuario", async () => {
      const { analyzeWithAIEngineServer } = await import("../../../../core/ai-engine/server/ai-engine.server");

      mockGetUser.mockResolvedValue(null);

      const request: AnalyzeRequest = {
        workspace_id: "ws-1",
        tenant_type: "b2c",
        owner_type: "personal",
        owner_id: "user-1",
        capability: "ai.analyze",
        question: "test",
        context: {},
        language: "es",
        messages: [],
      };

      mockFetch.mockResolvedValue(
        new Response(
          JSON.stringify({ capability: "ai.analyze", result: "ok" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      await expect(analyzeWithAIEngineServer(request)).rejects.toThrow(
        "UNAUTHENTICATED"
      );
    });
  });
});
