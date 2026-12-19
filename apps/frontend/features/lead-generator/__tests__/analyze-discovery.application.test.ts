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
  AnalyzeDiscoveryResult,
} from "../dto/analyze-discovery.dto";

import {
  analyzeDiscoveryApplication,
} from "../application/analyze-discovery.application";

const mockAnalyzeDiscovery = vi.fn();

vi.mock(
  "../services/analyze-discovery.service",
  () => ({
    analyzeDiscovery: (...args: unknown[]) => mockAnalyzeDiscovery(...args),
  }),
);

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
  mockAnalyzeDiscovery.mockResolvedValue(validResult);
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

describe("analyzeDiscoveryApplication", () => {
  it("1. Delega correctamente al servicio pasando todos los parámetros", async () => {
    const input = { ...baseInput, prospectId: "lead-123" };

    const result = await analyzeDiscoveryApplication(input);

    expect(mockAnalyzeDiscovery).toHaveBeenCalledWith(input);
    expect(result).toBe(validResult);
  });

  it("2. Pasa prospectId undefined cuando no se proporciona", async () => {
    const inputWithoutProspect = { ...baseInput };
    delete (inputWithoutProspect as any).prospectId;

    await analyzeDiscoveryApplication(inputWithoutProspect);

    const callArg = mockAnalyzeDiscovery.mock.calls[0][0];
    expect(callArg.prospectId).toBeUndefined();
  });

  it("3. Devuelve el resultado del servicio sin modificar", async () => {
    mockAnalyzeDiscovery.mockResolvedValue(validResult);

    const result = await analyzeDiscoveryApplication(baseInput);

    expect(result).toBe(validResult);
  });

  it("4. Propaga errores del servicio", async () => {
    mockAnalyzeDiscovery.mockRejectedValue(new Error("SERVICE_ERROR"));

    await expect(analyzeDiscoveryApplication(baseInput)).rejects.toThrow(
      "SERVICE_ERROR",
    );
  });
});
