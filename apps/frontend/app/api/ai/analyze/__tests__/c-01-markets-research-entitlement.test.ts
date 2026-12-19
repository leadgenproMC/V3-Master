import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/core/auth/server/get-user", () => ({
  getUser: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock("@/core/billing/services/billing-entitlements.service", () => ({
  getWorkspacePlanAndFeatures: vi.fn(),
}));
vi.mock("@/core/tenant/services/tenant.service", () => ({
  getWorkspaceTenantInfo: vi.fn(),
}));

import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import type { AnalyzeRequest } from "@/core/ai-engine/contracts/analyze.contract";
import { getUser } from "@/core/auth/server/get-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getWorkspacePlanAndFeatures } from "@/core/billing/services/billing-entitlements.service";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";

const mockedGetUser = vi.mocked(getUser);
const mockedCreateSupabaseServerClient = vi.mocked(createSupabaseServerClient);
const mockedGetWorkspacePlanAndFeatures = vi.mocked(getWorkspacePlanAndFeatures);
const mockedGetWorkspaceTenantInfo = vi.mocked(getWorkspaceTenantInfo);

const baseRequest: AnalyzeRequest = {
  workspace_id: "ws-1",
  tenant_type: "b2b",
  owner_type: "organization",
  owner_id: "ws-1",
  capability: "market_research",
  question: "¿Investiga este mercado?",
  context: {},
  language: "es",
};

beforeEach(() => {
  vi.resetAllMocks();
  mockedGetUser.mockResolvedValue({ id: "user-1" } as any);
  mockedCreateSupabaseServerClient.mockReturnValue({
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: "token-1", user: { id: "user-1" } } },
      }),
    },
  } as any);
  mockedGetWorkspaceTenantInfo.mockResolvedValue({
    tenantType: "b2b",
    ownerType: "organization",
    ownerId: "org-1",
  } as any);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("C-01: entitlement markets.research para capability market_research", () => {
  it("rechaza market_research cuando el usuario tiene ai.generate pero no markets.research", async () => {
    mockedGetWorkspacePlanAndFeatures.mockResolvedValue({
      plan: "free",
      features: ["dashboard.read", "leads.read", "ai.generate"],
    } as any);

    await expect(
      analyzeWithAIEngineServer(baseRequest)
    ).rejects.toThrow("MARKET_RESEARCH_REQUIRED");
  });

  it("permite market_research cuando el usuario tiene ai.generate y markets.research", async () => {
    mockedGetWorkspacePlanAndFeatures.mockResolvedValue({
      plan: "premium",
      features: [
        "dashboard.read",
        "leads.read",
        "ai.generate",
        "markets.research",
      ],
    } as any);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ capability: "market_research", result: {} }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeWithAIEngineServer(baseRequest);

    expect(result.capability).toBe("market_research");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("no requiere markets.research para capability discovery_analysis", async () => {
    mockedGetWorkspacePlanAndFeatures.mockResolvedValue({
      plan: "free",
      features: ["dashboard.read", "leads.read", "ai.generate"],
    } as any);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ capability: "discovery_analysis", result: {} }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeWithAIEngineServer({
      ...baseRequest,
      capability: "discovery_analysis",
    });

    expect(result.capability).toBe("discovery_analysis");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("no requiere markets.research para capability market_conversation", async () => {
    mockedGetWorkspacePlanAndFeatures.mockResolvedValue({
      plan: "free",
      features: ["dashboard.read", "leads.read", "ai.generate"],
    } as any);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ capability: "market_conversation", result: {} }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeWithAIEngineServer({
      ...baseRequest,
      capability: "market_conversation",
    });

    expect(result.capability).toBe("market_conversation");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rechaza antes de llamar al proveedor de IA cuando falta markets.research", async () => {
    mockedGetWorkspacePlanAndFeatures.mockResolvedValue({
      plan: "free",
      features: ["dashboard.read", "leads.read", "ai.generate"],
    } as any);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      analyzeWithAIEngineServer(baseRequest)
    ).rejects.toThrow("MARKET_RESEARCH_REQUIRED");

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
