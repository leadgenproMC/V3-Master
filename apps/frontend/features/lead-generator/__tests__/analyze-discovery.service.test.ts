import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import type {
  AnalyzeDiscoveryInput,
} from "../dto/analyze-discovery.dto";

import {
  analyzeDiscovery,
} from "../services/analyze-discovery.service";

const mockGetLeadApplication = vi.fn();
const mockBuildProspectEvidence = vi.fn();
const mockAnalyzeWithAIEngineServer = vi.fn();
const mockValidateDiscoveryAnalysisResult = vi.fn();

vi.mock(
  "@/features/lead-finder/application/get-lead.application",
  () => ({
    getLeadApplication: (...args: unknown[]) =>
      mockGetLeadApplication(...args),
  }),
);

vi.mock(
  "@/core/ai-engine/services/build-prospect-evidence.service",
  () => ({
    buildProspectEvidence: (...args: unknown[]) =>
      mockBuildProspectEvidence(...args),
  }),
);

vi.mock(
  "@/core/ai-engine/server/ai-engine.server",
  () => ({
    analyzeWithAIEngineServer: (...args: unknown[]) =>
      mockAnalyzeWithAIEngineServer(...args),
  }),
);

vi.mock(
  "@/core/ai-engine/contracts/discovery-analysis.contract",
  () => ({
    validateDiscoveryAnalysisResult: (...args: unknown[]) =>
      mockValidateDiscoveryAnalysisResult(...args),
  }),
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
  intelligence: {
    priority: "alta",
    facts: ["Tiene 5 sedes"],
    signals: ["Busca proveedores de software"],
    missingData: ["facturación anual"],
    recommendedAction: "Contactar CEO",
    nextStep: "Enviar propuesta",
    summary: "Oportunidad de alto valor",
  },
};

const validEvidence = [
  { id: "company_name", type: "fact", source: "discovery_lead", value: "Acme Corp", evidence_key: "company_name" },
  { id: "niche", type: "fact", source: "discovery_lead", value: "Dentistas", evidence_key: "niche" },
];

const validResult = {
  interpretation: "Oportunidad identificada",
  proposed_specification: { criteria: {} },
  signals: [],
  missing_information: [],
  questions: [],
  assumptions: [],
  evidence: validEvidence,
};

beforeEach(() => {
  vi.resetAllMocks();
  mockBuildProspectEvidence.mockReturnValue(validEvidence);
  mockValidateDiscoveryAnalysisResult.mockReturnValue(validResult);
});

afterEach(() => {
  vi.resetAllMocks();
});

const baseInput: AnalyzeDiscoveryInput = {
  workspaceId: "ws-123",
  userId: "user-123",
  question: "Analiza este prospecto",
  language: "es",
  messages: [],
};

describe("analyzeDiscovery service", () => {
  it("1. Prospecto válido: recupera lead, construye evidencia y llama al AI Engine", async () => {
    mockGetLeadApplication.mockResolvedValue(validLead);
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult });

    const result = await analyzeDiscovery({ ...baseInput, prospectId: "lead-123" });

    expect(mockGetLeadApplication).toHaveBeenCalledWith({
      workspaceId: "ws-123",
      leadId: "lead-123",
      userId: "user-123",
    });
    expect(mockBuildProspectEvidence).toHaveBeenCalledWith(
      {
        companyName: "Acme Corp",
        niche: "Dentistas",
        location: "Madrid",
        website: "https://acme.es",
        email: "contacto@acme.es",
        phone: "+34 600 000 001",
        qualification: "Alta oportunidad",
      },
      "discovery_lead",
    );
    expect(mockAnalyzeWithAIEngineServer).toHaveBeenCalledWith(
      expect.objectContaining({
        workspace_id: "ws-123",
        capability: "discovery_analysis",
        context: {
          prospect_id: "lead-123",
          evidence: validEvidence,
        },
        messages: [],
      }),
    );
    expect(result).toBe(validResult);
  });

  it("2. Prospecto inexistente: lanza LEAD_NOT_FOUND sin llamar al AI Engine", async () => {
    mockGetLeadApplication.mockResolvedValue(null);

    await expect(
      analyzeDiscovery({ ...baseInput, prospectId: "lead-inexistente" }),
    ).rejects.toThrow("LEAD_NOT_FOUND");

    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("3. Prospecto de otro workspace: getLeadApplication lanza WORKSPACE_ACCESS_DENIED", async () => {
    const error = new Error("WORKSPACE_ACCESS_DENIED");
    mockGetLeadApplication.mockRejectedValue(error);

    await expect(
      analyzeDiscovery({ ...baseInput, prospectId: "lead-otro-workspace" }),
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");

    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });

  it("7. Recuperación del prospecto mediante identidad y workspace del servidor", async () => {
    mockGetLeadApplication.mockResolvedValue(validLead);
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult });

    await analyzeDiscovery({ ...baseInput, prospectId: "lead-123" });

    expect(mockGetLeadApplication).toHaveBeenCalledWith({
      workspaceId: "ws-123",
      leadId: "lead-123",
      userId: "user-123",
    });
  });

  it("8. Construcción y transmisión de evidencia comercial al contexto", async () => {
    mockGetLeadApplication.mockResolvedValue(validLead);
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult });

    await analyzeDiscovery({ ...baseInput, prospectId: "lead-123" });

    expect(mockAnalyzeWithAIEngineServer).toHaveBeenCalledWith(
      expect.objectContaining({
        context: {
          prospect_id: "lead-123",
          evidence: validEvidence,
        },
      }),
    );
  });

  it("9. Contexto incompleto: lead con campos nulos no invalida el prospecto", async () => {
    const incompleteLead = { ...validLead, companyName: null, website: null, email: null, phone: null, qualification: null };
    mockGetLeadApplication.mockResolvedValue(incompleteLead);
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult });

    const result = await analyzeDiscovery({ ...baseInput, prospectId: "lead-123" });

    expect(result).toBe(validResult);
    expect(mockBuildProspectEvidence).toHaveBeenCalledWith(
      {
        companyName: "",
        niche: "Dentistas",
        location: "Madrid",
        website: null,
        email: null,
        phone: null,
        qualification: null,
      },
      "discovery_lead",
    );
  });

  it("10. Ausencia de prospectId: análisis general sin contexto inventado", async () => {
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult });

    const result = await analyzeDiscovery({ ...baseInput });

    expect(mockGetLeadApplication).not.toHaveBeenCalled();
    expect(mockAnalyzeWithAIEngineServer).toHaveBeenCalledWith(
      expect.objectContaining({
        context: {},
      }),
    );
    expect(result).toBe(validResult);
  });

  it("11. Propagación del historial de conversación", async () => {
    mockGetLeadApplication.mockResolvedValue(validLead);
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult });

    const messages = [
      { role: "user", content: "Pregunta previa" },
      { role: "assistant", content: "Respuesta previa" },
    ];

    await analyzeDiscovery({ ...baseInput, prospectId: "lead-123", messages });

    expect(mockAnalyzeWithAIEngineServer).toHaveBeenCalledWith(
      expect.objectContaining({
        messages,
      }),
    );
  });

  it("12. Respuesta válida según el contrato Zod", async () => {
    mockGetLeadApplication.mockResolvedValue(validLead);
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult });

    const result = await analyzeDiscovery({ ...baseInput, prospectId: "lead-123" });

    expect(mockValidateDiscoveryAnalysisResult).toHaveBeenCalledWith(validResult);
    expect(result).toBe(validResult);
  });

  it("13. Respuesta inválida según el contrato Zod", async () => {
    mockGetLeadApplication.mockResolvedValue(validLead);
    mockAnalyzeWithAIEngineServer.mockResolvedValue({ result: validResult });
    mockValidateDiscoveryAnalysisResult.mockImplementation(() => {
      throw new Error("ZOD_VALIDATION_FAILED");
    });

    await expect(
      analyzeDiscovery({ ...baseInput, prospectId: "lead-123" }),
    ).rejects.toThrow("ZOD_VALIDATION_FAILED");
  });

  it("14. Error AIEngineError se propaga", async () => {
    mockGetLeadApplication.mockResolvedValue(validLead);
    const aiError = new Error("AI_ENGINE_FAILED");
    (aiError as any).status = 502;
    (aiError as any).code = "AI_ENGINE_ERROR";
    mockAnalyzeWithAIEngineServer.mockRejectedValue(aiError);

    await expect(
      analyzeDiscovery({ ...baseInput, prospectId: "lead-123" }),
    ).rejects.toThrow("AI_ENGINE_FAILED");
  });

  it("15. Error desconocido se propaga", async () => {
    mockGetLeadApplication.mockResolvedValue(validLead);
    mockAnalyzeWithAIEngineServer.mockRejectedValue(new Error("UNKNOWN_ERROR"));

    await expect(
      analyzeDiscovery({ ...baseInput, prospectId: "lead-123" }),
    ).rejects.toThrow("UNKNOWN_ERROR");
  });

  it("16. Pregunta vacía lanza INVALID_DISCOVERY_QUESTION sin llamar al AI Engine", async () => {
    await expect(
      analyzeDiscovery({ ...baseInput, question: "   " }),
    ).rejects.toThrow("INVALID_DISCOVERY_QUESTION");

    expect(mockGetLeadApplication).not.toHaveBeenCalled();
    expect(mockAnalyzeWithAIEngineServer).not.toHaveBeenCalled();
  });
});
