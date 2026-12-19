import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/core/auth/server/get-user", () => ({
  getUser: vi.fn(),
}));
vi.mock("@/core/ai-engine/server/ai-engine.server", () => ({
  analyzeWithAIEngineServer: vi.fn(),
}));
vi.mock("@/features/lead-finder/application/get-lead.application", () => ({
  getLeadApplication: vi.fn(),
}));
vi.mock("@/core/ai-engine/services/build-prospect-evidence.service", () => ({
  buildProspectEvidence: vi.fn(),
}));
vi.mock("@/core/ai-engine/contracts/discovery-analysis.contract", () => ({
  validateDiscoveryAnalysisResult: vi.fn(),
}));

import { analyzeDiscovery } from "../services/analyze-discovery.service";
import { getUser } from "@/core/auth/server/get-user";
import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getLeadApplication } from "@/features/lead-finder/application/get-lead.application";
import { buildProspectEvidence } from "@/core/ai-engine/services/build-prospect-evidence.service";
import { validateDiscoveryAnalysisResult } from "@/core/ai-engine/contracts/discovery-analysis.contract";

const mockedGetUser = vi.mocked(getUser);
const mockedAnalyzeWithAIEngineServer = vi.mocked(analyzeWithAIEngineServer);
const mockedGetLeadApplication = vi.mocked(getLeadApplication);
const mockedBuildProspectEvidence = vi.mocked(buildProspectEvidence);
const mockedValidateDiscoveryAnalysisResult = vi.mocked(
  validateDiscoveryAnalysisResult
);

const validLead = {
  id: "lead-123",
  workspaceId: "ws-123",
  companyName: "Acme Corp",
  niche: "Dentistas",
  location: "Madrid",
  website: "https://acme.es",
  email: "contacto@acme.es",
  phone: "+34 600 000 001",
  qualification: "Alta oportunidad",
  status: "new",
  intelligence: {},
};

const validResult = {
  interpretation: "Oportunidad identificada",
  proposed_specification: { criteria: {} },
  signals: [],
  missing_information: [],
  questions: [],
  assumptions: [],
  evidence: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  mockedBuildProspectEvidence.mockReturnValue([]);
  mockedValidateDiscoveryAnalysisResult.mockReturnValue(validResult);
});

describe("C-02: analyzeDiscovery deriva identidad del servidor", () => {
  it("rechaza cuando no hay sesión de usuario autenticada", async () => {
    mockedGetUser.mockResolvedValue(null);

    await expect(
      analyzeDiscovery({
        workspaceId: "ws-123",
        userId: "user-attacker",
        question: "Analiza este prospecto",
      })
    ).rejects.toThrow("UNAUTHENTICATED");

    expect(mockedAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("usa el userId del servidor, no el proporcionado por el llamante", async () => {
    mockedGetUser.mockResolvedValue({ id: "user-authenticado" } as any);
    mockedGetLeadApplication.mockResolvedValue(validLead as any);
    mockedAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult } as any);

    // El llamante intenta pasar un userId diferente (ataque de suplantación)
    await analyzeDiscovery({
      workspaceId: "ws-123",
      userId: "user-atacante",
      prospectId: "lead-123",
      question: "Analiza este prospecto",
    });

    // getLeadApplication debe recibir el userId autenticado del servidor
    expect(mockedGetLeadApplication).toHaveBeenCalledWith({
      workspaceId: "ws-123",
      leadId: "lead-123",
      userId: "user-authenticado",
    });
  });

  it("no llama al AI Engine cuando no hay sesión de usuario", async () => {
    mockedGetUser.mockResolvedValue(null);

    await expect(
      analyzeDiscovery({
        workspaceId: "ws-123",
        userId: "cualquier-id",
        question: "test",
      })
    ).rejects.toThrow("UNAUTHENTICATED");

    expect(mockedAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });
});
