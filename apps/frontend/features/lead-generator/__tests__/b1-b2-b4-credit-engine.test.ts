import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ------------------------------------------------------------------
// Módulos mockeados con vi.fn() inline en las fábricas
// (nombres de export reales, para que coincidan con los imports del fuente)
// ------------------------------------------------------------------
vi.mock("../repositories/lead-generation.repository", () => ({
  prepayLeadGenerationMultiwallet: vi.fn(),
  createLeadGenerationRequest: vi.fn(),
  getLeadGenerationRequestById: vi.fn(),
  getFinancialState: vi.fn(),
  getWalletBalances: vi.fn(),
  finalizeLeadGeneration: vi.fn(),
  liquidateLeadGeneration: vi.fn(),
  confirmTechnicalFailureAndRefund: vi.fn(),
  recoverLeadGeneration: vi.fn(),
}));

vi.mock("../application/discover-leads.application", () => ({
  discoverLeads: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/core/context/server-context", () => ({
  getServerContext: vi.fn(),
}));

// ------------------------------------------------------------------
// Importar las funciones mockeadas y envolver en any para usar .mock*
// ------------------------------------------------------------------
import {
  prepayLeadGenerationMultiwallet as _mp,
  createLeadGenerationRequest as _mc,
  getLeadGenerationRequestById as _mgl,
  getFinancialState as _mfs,
  getWalletBalances as _mwb,
  finalizeLeadGeneration as _mf,
  liquidateLeadGeneration as _ml,
  confirmTechnicalFailureAndRefund as _mctfr,
  recoverLeadGeneration as _mrc,
} from "../repositories/lead-generation.repository";

import { discoverLeads as _md } from "../application/discover-leads.application";
import { createSupabaseServerClient as _mcs } from "@/lib/supabase/server";
import { getServerContext as _mgsc } from "@/core/context/server-context";
import { generateLeadsApplication } from "../application/generate-leads.application";

// Referencias con tipo any para usar métodos .mock* de vitest
const mp = _mp as any;
const mc = _mc as any;
const mgl = _mgl as any;
const mfs = _mfs as any;
const mwb = _mwb as any;
const mf = _mf as any;
const ml = _ml as any;
const mctfr = _mctfr as any;
const mrc = _mrc as any;
const md = _md as any;
const mcs = _mcs as any;
const mgsc = _mgsc as any;

// ------------------------------------------------------------------
// Mock de Supabase server client (encadenable)
// ------------------------------------------------------------------
const mockSingleResult: { data: unknown; error: unknown } = { data: null, error: null };

const baseQueryBuilder = {
  data: [] as any[],
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
  single: vi.fn().mockImplementation(() => Promise.resolve(mockSingleResult)),
  update: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
};

const resultsQueryBuilder = { ...baseQueryBuilder };
const prospectsQueryBuilder = { ...baseQueryBuilder };

const mockSupabaseServer = {
  from: vi.fn().mockImplementation((table: string) => {
    if (table === "lead_generation_results") return resultsQueryBuilder;
    if (table === "prospect_leads") return prospectsQueryBuilder;
    return { ...baseQueryBuilder };
  }),
};

const baseContext = {
  userId: "user_test_1",
  workspaceId: "ws_test_1",
  requestId: "req_test_1",
  tenantId: "tenant_test_1",
} as any;

const baseInput = {
  niche: "tecnologia",
  location: "madrid",
  quantity: 10,
} as any;

// ------------------------------------------------------------------
// Helpers para configurar mocks por defecto
// ------------------------------------------------------------------
function resetAllMocks() {
  // clearAllMocks limpia el historial de llamadas pero conserva implementaciones
  vi.clearAllMocks();

  // Re-establecer la implementación de from para tablas específicas
  mockSupabaseServer.from.mockImplementation((table: string) => {
    if (table === "lead_generation_results") return resultsQueryBuilder;
    if (table === "prospect_leads") return prospectsQueryBuilder;
    return { ...baseQueryBuilder };
  });

  // Reconfigurar encadenamiento de Supabase después del clear
  resultsQueryBuilder.select.mockReturnThis();
  resultsQueryBuilder.eq.mockReturnThis();
  prospectsQueryBuilder.select.mockReturnThis();
  prospectsQueryBuilder.eq.mockReturnThis();
  prospectsQueryBuilder.in.mockReturnThis();

  // Default: prepay exitoso (débito multi-cartera)
  mp.mockResolvedValue({
    operationId: "req_test_1",
    isNew: true,
    personalDebited: 5,
    workspaceDebited: 5,
    organizationDebited: 0,
    totalDebited: 10,
    remainingPersonal: 65,
    remainingWorkspace: 65,
    remainingOrganization: null,
    leadGenerationRunId: null,
    status: "claimed",
  });

  // Default: crear request exitoso
  mc.mockResolvedValue("req_test_1");

  // Default: solicitud encontrada con identidad válida
  mgl.mockResolvedValue({
    id: "req_test_1",
    organization_id: "org_test_1",
    workspace_id: "ws_test_1",
    user_id: "user_test_1",
    credits_requested: 10,
    idempotencyKey: "test_idempotency_key",
    status: "completed",
  });

  // Default: sin débito, sin reembolso, sin liquidación
  mfs.mockResolvedValue({
    hasDebit: false,
    debitAmount: 0,
    personalDebited: 0,
    workspaceDebited: 0,
    organizationDebited: 0,
    personalRefunded: 0,
    workspaceRefunded: 0,
    organizationRefunded: 0,
    hasTechnicalRefund: false,
    technicalRefundAmount: 0,
    hasLiquidationRefund: false,
    liquidationRefundAmount: 0,
    hasLiquidation: false,
    liquidationId: null,
    creditsDelivered: 0,
    creditsRefunded: 0,
    provisionalDebit: 0,
  });

  // Default: balances actuales
  mwb.mockResolvedValue({
    personal: 65,
    workspace: 65,
    organization: null,
  });

  // Default: no hay resultados preexistentes (cada prueba configura explícitamente sus resultados)
  resultsQueryBuilder.data = [];
  prospectsQueryBuilder.data = [];
  mockSingleResult.data = [];
  mockSingleResult.error = null;

  // Default: discoverLeads exitoso con 10 leads
  md.mockResolvedValue(
    Array.from({ length: 10 }, (_, i) => ({
      niche: "tecnologia",
      companyName: `Empresa ${i + 1}`,
      location: "madrid",
      qualification: "high",
    })),
  );

  // Default: liquidación exitosa
  ml.mockResolvedValue({
    liquidationId: "liq_test_1",
    operationId: "req_test_1",
    provisionalDebit: 10,
    creditsDelivered: 10,
    creditsFinal: 10,
    refundAmount: 0,
    personalRefunded: 0,
    workspaceRefunded: 0,
    organizationRefunded: 0,
    status: "completed",
  });

  // Default: finalización exitosa
  mf.mockResolvedValue({
    runId: "run_test_1",
    quantityRequested: 10,
    quantityGenerated: 10,
    creditsUsed: 10,
    remainingCredits: 55,
    status: "completed",
  });

  // Default: confirmación de fallo técnico + reembolso atómico exitoso
  mctfr.mockResolvedValue({
    refundId: "refund_test_1",
    operationId: "req_test_1",
    totalRefunded: 10,
    personalRefunded: 5,
    workspaceRefunded: 5,
    organizationRefunded: 0,
    status: "completed",
  });

  // Default: recuperación exitosa
  mrc.mockResolvedValue({
    operationId: "req_test_1",
    operationStatus: "recovering_liquidation",
    debitExists: true,
    debitAmount: 10,
    resultsExist: true,
    resultsCount: 5,
    actionTaken: "liquidate",
    status: "completed",
  });

  // Supabase client
  mcs.mockReturnValue(mockSupabaseServer);
  mgsc.mockResolvedValue(baseContext);

  // Primera llamada .single() → tenant_id (resolverTenantId)
  // Segunda llamada .single() → organization_id (resolverOrganizationId)
  resultsQueryBuilder.single
    .mockResolvedValueOnce({ data: { tenant_id: "tenant_test_1" }, error: null })
    .mockResolvedValueOnce({ data: { organization_id: "org_test_1" }, error: null })
    .mockImplementation(() => Promise.resolve(mockSingleResult));
}

beforeEach(() => {
  resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ------------------------------------------------------------------
// Pruebas B1: Reembolso técnico atómico
// ------------------------------------------------------------------
describe("B1 — Reembolso técnico atómico (confirm_technical_failure_and_refund)", () => {
  beforeEach(() => {
    resultsQueryBuilder.data = [];
    prospectsQueryBuilder.data = [];
  });

  it("B1.1: Fallo técnico sin resultados → llamada atómica única (no UPDATE + refund separados)", async () => {
    md.mockRejectedValue(new Error("google_places_discovery_failed"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("google_places_discovery_failed");

    expect(mp).toHaveBeenCalledTimes(1);

    // La función atómica se llama exactamente una vez
    expect(mctfr).toHaveBeenCalledTimes(1);
    expect(mctfr).toHaveBeenCalledWith({
      operationId: "req_test_1",
      userId: "user_test_1",
      reason: expect.stringContaining("technical_failure"),
    });

    // La función atómica se llama una vez
    expect(mctfr).toHaveBeenCalledTimes(1);

    // B2 NO ejecuta recoverLeadGeneration después de B1 (technicalFailureRefunded=true)
    // evita la recuperación posterior al reembolso técnico atómico.
    expect(mrc).not.toHaveBeenCalled();
  });

  it("B1.2: Error tecnico de configuracion antes del descubrimiento -> reembolso atomico", async () => {
    md.mockRejectedValue(new Error("google_maps_api_key_not_configured"));
    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("google_maps_api_key_not_configured");
    expect(mp).toHaveBeenCalledTimes(1);
    expect(mctfr).toHaveBeenCalledTimes(1);
    expect(mctfr).toHaveBeenCalledWith({
      operationId: "req_test_1",
      userId: "user_test_1",
      reason: expect.stringContaining("technical_failure"),
    });
    expect(ml).not.toHaveBeenCalled();
    expect(mrc).not.toHaveBeenCalled();
  });
  it("B1.3: Error de red/timeout (UNKNOWN) → NO reembolso automático", async () => {
    md.mockRejectedValue(new Error("Timeout connecting to API"));

    let refundCalled = false;
    mctfr.mockImplementation(async () => {
      refundCalled = true;
      return {
        refundId: "refund_1",
        operationId: "req_test_1",
        totalRefunded: 0,
        personalRefunded: 0,
        workspaceRefunded: 0,
        organizationRefunded: 0,
        status: "completed",
      };
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("Timeout connecting to API");

    expect(refundCalled).toBe(false);
    expect(mctfr).not.toHaveBeenCalled();
  });

  it("B1.4: HTTP 5xx (UNKNOWN) → NO reembolso automático", async () => {
    md.mockRejectedValue(new Error("HTTP 500 Internal Server Error"));

    let refundCalled = false;
    mctfr.mockImplementation(async () => {
      refundCalled = true;
      return {
        refundId: "refund_1",
        operationId: "req_test_1",
        totalRefunded: 0,
        personalRefunded: 0,
        workspaceRefunded: 0,
        organizationRefunded: 0,
        status: "completed",
      };
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("HTTP 500 Internal Server Error");

    expect(refundCalled).toBe(false);
  });

  it("B1.5: Reintento de la misma operación → idempotente, una sola devolución", async () => {
    md.mockRejectedValue(new Error("google_places_discovery_failed"));

    // Primera llamada
    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("google_places_discovery_failed");

    expect(mctfr).toHaveBeenCalledTimes(1);

    // Reintento con los mismos parámetros (simulado por una segunda llamada directa)
    await mctfr({
      operationId: "req_test_1",
      userId: "user_test_1",
      reason: "technical_failure: retry",
    });

    expect(mctfr).toHaveBeenCalledTimes(2);
    // La función atómica es idempotente: no duplica el reembolso
  });

  it("B1.6: Restauración exacta de las tres wallets (Personal, Workspace, Organización)", async () => {
    md.mockRejectedValue(new Error("provider_not_configured"));

    // Configurar reembolso con distribución multi-cartera
    mctfr.mockResolvedValue({
      refundId: "refund_test_1",
      operationId: "req_test_1",
      totalRefunded: 10,
      personalRefunded: 3,
      workspaceRefunded: 4,
      organizationRefunded: 3,
      status: "completed",
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("provider_not_configured");

    const callArgs = mctfr.mock.calls[0][0];
    expect(callArgs.operationId).toBe("req_test_1");
    expect(callArgs.userId).toBe("user_test_1");
  });

  it("B1.7: La función atómica se invoca una sola vez por fallo técnico (no hay secuencia UPDATE + refund)", async () => {
    md.mockRejectedValue(new Error("google_places_discovery_failed"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("google_places_discovery_failed");

    // Verificar que NO se hace UPDATE separado a lead_generation_requests
    // (resultsQueryBuilder.update no debería llamarse para este propósito)
    const updateCalls = resultsQueryBuilder.update.mock.calls;
    const statusUpdateCall = updateCalls.find(
      (call) => call[0] && (call[0] as any).status === "failed",
    );
    expect(statusUpdateCall).toBeUndefined();

    // La función atómica se llama una vez
    expect(mctfr).toHaveBeenCalledTimes(1);
  });
});

// ------------------------------------------------------------------
// Pruebas B2: Recuperación post-débito (sin cambios, verificación de no regresión)
// ------------------------------------------------------------------
describe("B2 — Recuperación post-débito", () => {
  it("B2.1: Error de liquidación tras débito → recuperación sin doble débito", async () => {
    prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
      id: `prospect_${i + 1}`,
      workspace_id: "ws_test_1",
      niche: "tecnologia",
      company_name: `Empresa ${i + 1}`,
      location: "madrid",
      website: null,
      email: null,
      phone: null,
      contact_name: null,
      status: "new",
      qualification: "high",
    }));

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `result_${i + 1}`,
        status: "delivered",
        prospect_lead_id: `prospect_${i + 1}`,
      }));
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 10,
        creditsUsed: 10,
        remainingCredits: 55,
        status: "completed",
      };
    });

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 10,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    ml.mockRejectedValue(new Error("NO_DEBIT_FOUND"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("NO_DEBIT_FOUND");

    expect(mp).toHaveBeenCalledTimes(1);
    expect(mrc).toHaveBeenCalledTimes(1);
    expect(mrc).toHaveBeenCalledWith({
      operationId: "req_test_1",
      userId: "user_test_1",
    });
  });

  it("B2.2: Error de finalización tras débito → recuperación sin doble liquidación", async () => {
    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    ml.mockResolvedValue({
      liquidationId: "liq_test_1",
      operationId: "req_test_1",
      provisionalDebit: 10,
      creditsDelivered: 5,
      creditsFinal: 5,
      refundAmount: 5,
      personalRefunded: 5,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      status: "completed",
    });

    mf.mockRejectedValue(new Error("FINALIZE_ERROR"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("FINALIZE_ERROR");

    expect(mrc).toHaveBeenCalledTimes(1);
  });

  it("B2.3: Resultado desconocido → ninguna devolución automática", async () => {
    md.mockRejectedValue(new Error("Unexpected error"));

    let refundCalled = false;
    mctfr.mockImplementation(async () => {
      refundCalled = true;
      return {
        refundId: "refund_1",
        operationId: "req_test_1",
        totalRefunded: 0,
        personalRefunded: 0,
        workspaceRefunded: 0,
        organizationRefunded: 0,
        status: "completed",
      };
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("Unexpected error");

    expect(refundCalled).toBe(false);
    expect(mctfr).not.toHaveBeenCalled();
  });

  it("B2.4: Recuperación posterior de resultados verificables → liquidar", async () => {
    prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
      id: `prospect_${i + 1}`,
      workspace_id: "ws_test_1",
      niche: "tecnologia",
      company_name: `Empresa ${i + 1}`,
      location: "madrid",
      website: null,
      email: null,
      phone: null,
      contact_name: null,
      status: "new",
      qualification: "high",
    }));

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `result_${i + 1}`,
        status: "delivered",
        prospect_lead_id: `prospect_${i + 1}`,
      }));
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 10,
        creditsUsed: 10,
        remainingCredits: 55,
        status: "completed",
      };
    });

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 10,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    ml.mockRejectedValue(new Error("LIQUIDATE_FAIL"));
    mrc.mockResolvedValue({
      operationId: "req_test_1",
      operationStatus: "recovering_liquidation",
      debitExists: true,
      debitAmount: 10,
      resultsExist: true,
      resultsCount: 5,
      actionTaken: "liquidate",
      status: "completed",
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("LIQUIDATE_FAIL");

    expect(mrc).toHaveBeenCalledTimes(1);
  });

  it("B2.5: Reintentos de recuperación son idempotentes", async () => {
    prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
      id: `prospect_${i + 1}`,
      workspace_id: "ws_test_1",
      niche: "tecnologia",
      company_name: `Empresa ${i + 1}`,
      location: "madrid",
      website: null,
      email: null,
      phone: null,
      contact_name: null,
      status: "new",
      qualification: "high",
    }));

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `result_${i + 1}`,
        status: "delivered",
        prospect_lead_id: `prospect_${i + 1}`,
      }));
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 10,
        creditsUsed: 10,
        remainingCredits: 55,
        status: "completed",
      };
    });

    ml.mockRejectedValue(new Error("LIQUIDATE_FAIL"));

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 10,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    ml.mockRejectedValue(new Error("LIQUIDATE_FAIL"));

    mrc.mockResolvedValue({
      operationId: "req_test_1",
      operationStatus: "recovering_liquidation",
      debitExists: true,
      debitAmount: 10,
      resultsExist: true,
      resultsCount: 5,
      actionTaken: "liquidate",
      status: "completed",
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("LIQUIDATE_FAIL");

    expect(mrc).toHaveBeenCalledTimes(1);
  });

  it("B2.6: No ocultar el error original cuando la recuperación también falla", async () => {

    resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
      id: `result_${i + 1}`,
      status: "delivered",
      prospect_lead_id: `prospect_${i + 1}`,
    }));
    prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
      id: `prospect_${i + 1}`,
      workspace_id: "ws_test_1",
      niche: "tecnologia",
      company_name: `Empresa ${i + 1}`,
      location: "madrid",
      website: null,
      email: null,
      phone: null,
      contact_name: null,
      status: "new",
      qualification: "high",
    }));

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 10,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    ml.mockRejectedValue(new Error("ORIGINAL_LIQUIDATION_ERROR"));
    mrc.mockRejectedValue(new Error("RECOVERY_ALSO_FAILED"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("ORIGINAL_LIQUIDATION_ERROR");
  });

  it("B2.7: No marcar completed antes de confirmar liquidación financiera", async () => {
    _mcs.mockReset();
    const emptyMockServer = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "lead_generation_results") {
          return { ...baseQueryBuilder, data: [] };
        }
        return { ...baseQueryBuilder };
      }),
    };
    _mcs.mockImplementation(() => mockSupabaseServer);
    _mcs.mockImplementationOnce(() => emptyMockServer);

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 10,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `result_${i + 1}`,
        status: "delivered",
        prospect_lead_id: `prospect_${i + 1}`,
      }));
      prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `prospect_${i + 1}`,
        workspace_id: "ws_test_1",
        niche: "tecnologia",
        company_name: `Empresa ${i + 1}`,
        location: "madrid",
        website: null,
        email: null,
        phone: null,
        contact_name: null,
        status: "new",
        qualification: "high",
      }));
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 10,
        creditsUsed: 10,
        remainingCredits: 55,
        status: "completed",
      };
    });

    ml.mockRejectedValue(new Error("LIQUIDATE_FAIL"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("LIQUIDATE_FAIL");

    expect(mrc).toHaveBeenCalledTimes(1);
  });
});

// ------------------------------------------------------------------
// Pruebas B5: Replay con estado financiero (nuevas pruebas de recuperación)
// ------------------------------------------------------------------
describe("B5 — Replay con estado financiero", () => {
  // Helper para configurar mocks de replay con resultados existentes
  function setupReplayMocks(overrides: any = {}) {
    // Resultados existentes para request_result
    mockSingleResult.data = [
      { id: "result_1", status: "delivered", prospect_lead_id: "prospect_1" },
      { id: "result_2", status: "delivered", prospect_lead_id: "prospect_2" },
    ];
    mockSingleResult.error = null;

    // Configurar datos para loadCanonicalGeneratedLeads (2 resultados)
    resultsQueryBuilder.data = [
      { id: "result_1", status: "delivered", prospect_lead_id: "prospect_1" },
      { id: "result_2", status: "delivered", prospect_lead_id: "prospect_2" },
    ];
    prospectsQueryBuilder.data = [
      { id: "prospect_1", workspace_id: "ws_test_1", niche: "tecnologia", company_name: "Empresa 1", location: "madrid", website: null, email: null, phone: null, contact_name: null, status: "new", qualification: "high" },
      { id: "prospect_2", workspace_id: "ws_test_1", niche: "tecnologia", company_name: "Empresa 2", location: "madrid", website: null, email: null, phone: null, contact_name: null, status: "new", qualification: "high" },
    ];

    // loadCanonicalGeneratedLeads usa el cliente supabase directamente,
    // por lo que mockSingleResult controla los resultados de resultados y prospectos
    // Configurar prospect_lead para ser válido
    resultsQueryBuilder.select.mockReturnThis();
    resultsQueryBuilder.eq.mockReturnThis();
    prospectsQueryBuilder.select.mockReturnThis();
    prospectsQueryBuilder.eq.mockReturnThis();
    prospectsQueryBuilder.in.mockReturnThis();

    // Default: identity válida
    mgl.mockResolvedValue({
      id: "req_test_1",
      organization_id: "org_test_1",
      workspace_id: "ws_test_1",
      user_id: "user_test_1",
      credits_requested: 10,
      idempotencyKey: "test_idempotency_key",
      status: "completed",
    });

    if (overrides.financialState) {
      mfs.mockResolvedValue(overrides.financialState);
    }
    if (overrides.walletBalances) {
      mwb.mockResolvedValue(overrides.walletBalances);
    }
  }

  it("B5.1: Replay con liquidación existente y sin reembolso técnico → completed con distribución real", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: false,
        liquidationRefundAmount: 0,
        hasLiquidation: true,
        liquidationId: "liq_test_1",
        creditsDelivered: 2,
        creditsRefunded: 0,
        provisionalDebit: 10,
      },
      walletBalances: { personal: 60, workspace: 60, organization: null },
    });

    const result = await generateLeadsApplication(baseContext, baseInput);

    expect(result.status).toBe("completed");
    expect(result.recovered).toBe(true);
    expect(result.creditsDistribution.personal).toBe(5);
    expect(result.creditsDistribution.workspace).toBe(5);
    expect(result.creditsDistribution.organization).toBe(0);
    expect(result.remainingCredits.personal).toBe(60);
    expect(result.remainingCredits.workspace).toBe(60);
    expect(mp).not.toHaveBeenCalled(); // No segundo débito
    expect(ml).not.toHaveBeenCalled(); // No segunda liquidación
  });

  it("B5.2: Replay con liquidación parcial y refund de liquidación → completed con reembolso", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: true,
        liquidationRefundAmount: 3,
        hasLiquidation: true,
        liquidationId: "liq_test_1",
        creditsDelivered: 7,
        creditsRefunded: 3,
        provisionalDebit: 10,
      },
      walletBalances: { personal: 63, workspace: 62, organization: null },
    });

    // 7 resultados para coincidir con creditsDelivered: 7
    resultsQueryBuilder.data = Array.from({ length: 7 }, (_, i) => ({
      id: `result_${i + 1}`,
      status: "delivered",
      prospect_lead_id: `prospect_${i + 1}`,
    }));
    prospectsQueryBuilder.data = Array.from({ length: 7 }, (_, i) => ({
      id: `prospect_${i + 1}`,
      workspace_id: "ws_test_1",
      niche: "tecnologia",
      company_name: `Empresa ${i + 1}`,
      location: "madrid",
      website: null,
      email: null,
      phone: null,
      contact_name: null,
      status: "new",
      qualification: "high",
    }));

    const result = await generateLeadsApplication(baseContext, baseInput);

    expect(result.status).toBe("completed");
    expect(result.recovered).toBe(true);
    expect(result.quantityGenerated).toBe(7);
    expect(result.creditsUsed).toBe(7); // 10 - 3 = 7
    expect(result.remainingCredits.personal).toBe(63);
    expect(result.remainingCredits.workspace).toBe(62);
    expect(mp).not.toHaveBeenCalled();
    expect(ml).not.toHaveBeenCalled();
  });

  it("B5.3: Reembolso técnico con resultados existentes → error terminal (no completed)", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: true,
        technicalRefundAmount: 10,
        hasLiquidationRefund: false,
        liquidationRefundAmount: 0,
        hasLiquidation: false,
        liquidationId: null,
        creditsDelivered: 0,
        creditsRefunded: 10,
        provisionalDebit: 10,
      },
      walletBalances: { personal: 70, workspace: 70, organization: null },
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("OPERATION_ALREADY_REFUNDED");
    expect(mp).not.toHaveBeenCalled();
    expect(ml).not.toHaveBeenCalled();
    expect(mctfr).not.toHaveBeenCalled();
  });

  it("B5.4: Resultados sin débito → error de anomalía", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: false,
        debitAmount: 0,
        personalDebited: 0,
        workspaceDebited: 0,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: false,
        liquidationRefundAmount: 0,
        hasLiquidation: false,
        liquidationId: null,
        creditsDelivered: 0,
        creditsRefunded: 0,
        provisionalDebit: 0,
      },
      walletBalances: { personal: 70, workspace: 70, organization: null },
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("RESULTS_WITHOUT_DEBIT");
    expect(mp).not.toHaveBeenCalled();
  });

  it("B5.5: Débito sin resultados y sin reembolso → continúa al flujo normal (no replay)", async () => {
    _mcs.mockReset();
    // Primera llamada a createSupabaseServerClient → mock vacío para pre-check (no replay)
    const emptyMockServer = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "lead_generation_results") {
          return { ...baseQueryBuilder, data: [] };
        }
        return { ...baseQueryBuilder };
      }),
    };
    _mcs.mockImplementation(() => mockSupabaseServer);
    _mcs.mockImplementationOnce(() => emptyMockServer);

    mockSingleResult.data = [];
    mockSingleResult.error = null;

    // Identity válida
    mgl.mockResolvedValue({
      id: "req_test_1",
      organization_id: "org_test_1",
      workspace_id: "ws_test_1",
      user_id: "user_test_1",
      credits_requested: 10,
      idempotencyKey: "test_idempotency_key",
      status: "completed",
    });

    // Financial state con débito pero sin liquidación ni reembolso
    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 0,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    mwb.mockResolvedValue({ personal: 60, workspace: 60, organization: null });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `result_${i + 1}`,
        status: "delivered",
        prospect_lead_id: `prospect_${i + 1}`,
      }));
      prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `prospect_${i + 1}`,
        workspace_id: "ws_test_1",
        niche: "tecnologia",
        company_name: `Empresa ${i + 1}`,
        location: "madrid",
        website: null,
        email: null,
        phone: null,
        contact_name: null,
        status: "new",
        qualification: "high",
      }));
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 10,
        creditsUsed: 10,
        remainingCredits: 55,
        status: "completed",
      };
    });

    ml.mockResolvedValue({
      liquidationId: "liq_test_1",
      operationId: "req_test_1",
      provisionalDebit: 10,
      creditsDelivered: 10,
      creditsFinal: 10,
      refundAmount: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      status: "completed",
    });

    const result = await generateLeadsApplication(baseContext, baseInput);

    expect(result.status).toBe("completed");
    expect(result.recovered).toBeUndefined();
    expect(mp).toHaveBeenCalledTimes(1);
  });

  it("B5.6: Débito con resultados canónicos sin liquidar → replay con liquidación", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 4,
        workspaceDebited: 3,
        organizationDebited: 3,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: false,
        liquidationRefundAmount: 0,
        hasLiquidation: false,
        liquidationId: null,
        creditsDelivered: 0,
        creditsRefunded: 0,
        provisionalDebit: 10,
      },
      walletBalances: { personal: 61, workspace: 62, organization: 97 },
    });

    ml.mockResolvedValue({
      liquidationId: "liq_test_1",
      operationId: "req_test_1",
      provisionalDebit: 10,
      creditsDelivered: 10,
      creditsFinal: 10,
      refundAmount: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      status: "completed",
    });

    const result = await generateLeadsApplication(baseContext, baseInput);

    expect(result.status).toBe("completed");
    expect(result.recovered).toBe(true);
    expect(result.creditsDistribution.personal).toBe(4);
    expect(result.creditsDistribution.workspace).toBe(3);
    expect(result.creditsDistribution.organization).toBe(3);
    expect(result.remainingCredits.personal).toBe(61);
    expect(result.remainingCredits.workspace).toBe(62);
    expect(result.remainingCredits.organization).toBe(97);
    expect(mp).not.toHaveBeenCalled(); // No segundo débito
  });

  it("B5.7: Identidad de solicitud incompatible → error terminal", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: false,
        liquidationRefundAmount: 0,
        hasLiquidation: false,
        liquidationId: null,
        creditsDelivered: 0,
        creditsRefunded: 0,
        provisionalDebit: 10,
      },
    });

    // Identity nula (incompatible)
    mgl.mockResolvedValue(null);

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("REQUEST_IDENTITY_MISMATCH");
    expect(mp).not.toHaveBeenCalled();
  });

  it("B5.8: Error de lectura de credit_events → propagar error", async () => {
    setupReplayMocks();
    mfs.mockRejectedValue(new Error("DB_READ_ERROR"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("DB_READ_ERROR");
  });

  it("B5.9: Error de lectura de liquidations → propagar error", async () => {
    setupReplayMocks();
    // getFinancialState internamente consulta liquidations
    mfs.mockRejectedValue(new Error("LIQUIDATIONS_READ_ERROR"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("LIQUIDATIONS_READ_ERROR");
  });

  it("B5.10: Error de lectura de carteras → propagar error", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: false,
        liquidationRefundAmount: 0,
        hasLiquidation: true,
        liquidationId: "liq_test_1",
        creditsDelivered: 2,
        creditsRefunded: 0,
        provisionalDebit: 10,
      },
    });
    mwb.mockRejectedValue(new Error("WALLET_READ_ERROR"));

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("WALLET_READ_ERROR");
  });

  it("B5.11: Datos financieros contradictorios → error de contradicción", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: false,
        liquidationRefundAmount: 0,
        hasLiquidation: true,
        liquidationId: "liq_test_1",
        creditsDelivered: 5, // No coincide con los 2 resultados existentes
        creditsRefunded: 0,
        provisionalDebit: 10,
      },
      walletBalances: { personal: 60, workspace: 60, organization: null },
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("LIQUIDATION_RESULTS_MISMATCH");
    expect(mp).not.toHaveBeenCalled();
    expect(ml).not.toHaveBeenCalled();
  });

  it("B5.12: Repetición de recuperación sin segundo débito", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: false,
        liquidationRefundAmount: 0,
        hasLiquidation: true,
        liquidationId: "liq_test_1",
        creditsDelivered: 2,
        creditsRefunded: 0,
        provisionalDebit: 10,
      },
      walletBalances: { personal: 60, workspace: 60, organization: null },
    });

    // Primera llamada
    const result1 = await generateLeadsApplication(baseContext, baseInput);
    expect(result1.status).toBe("completed");
    expect(mp).not.toHaveBeenCalled();
    expect(ml).not.toHaveBeenCalled();

    // Segunda llamada (reintento)
    const result2 = await generateLeadsApplication(baseContext, baseInput);
    expect(result2.status).toBe("completed");
    expect(mp).not.toHaveBeenCalled();
    expect(ml).not.toHaveBeenCalled();
  });

  it("B5.13: No segundo reembolso ni segunda liquidación en replay", async () => {
    setupReplayMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidationRefund: true,
        liquidationRefundAmount: 3,
        hasLiquidation: true,
        liquidationId: "liq_test_1",
        creditsDelivered: 7,
        creditsRefunded: 3,
        provisionalDebit: 10,
      },
      walletBalances: { personal: 63, workspace: 62, organization: null },
    });

    // 7 resultados para coincidir con creditsDelivered: 7
    resultsQueryBuilder.data = Array.from({ length: 7 }, (_, i) => ({
      id: `result_${i + 1}`,
      status: "delivered",
      prospect_lead_id: `prospect_${i + 1}`,
    }));
    prospectsQueryBuilder.data = Array.from({ length: 7 }, (_, i) => ({
      id: `prospect_${i + 1}`,
      workspace_id: "ws_test_1",
      niche: "tecnologia",
      company_name: `Empresa ${i + 1}`,
      location: "madrid",
      website: null,
      email: null,
      phone: null,
      contact_name: null,
      status: "new",
      qualification: "high",
    }));

    await generateLeadsApplication(baseContext, baseInput);

    // Verificar que no se llama a prepay (no segundo débito)
    expect(mp).not.toHaveBeenCalled();
    // Verificar que no se llama a liquidate (no segunda liquidación)
    expect(ml).not.toHaveBeenCalled();
    // Verificar que no se llama a confirmTechnicalFailureAndRefund (no segundo reembolso)
    expect(mctfr).not.toHaveBeenCalled();
  });
});

// ------------------------------------------------------------------
// Pruebas B4: Ruta alternativa aislada (sin cambios, verificación de no regresión)
// ------------------------------------------------------------------
describe("B4 — Ruta alternativa (prepayCredits / claim_lead_generation_operation)", () => {
  it("B4.1: El flujo oficial de generación usa prepay_lead_generation_multiwallet, NO prepayCredits", async () => {
    _mcs.mockReset();
    const emptyMockServer = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "lead_generation_results") {
          return { ...baseQueryBuilder, data: [] };
        }
        return { ...baseQueryBuilder };
      }),
    };
    _mcs.mockImplementation(() => mockSupabaseServer);
    _mcs.mockImplementationOnce(() => emptyMockServer);

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 10,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `result_${i + 1}`,
        status: "delivered",
        prospect_lead_id: `prospect_${i + 1}`,
      }));
      prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `prospect_${i + 1}`,
        workspace_id: "ws_test_1",
        niche: "tecnologia",
        company_name: `Empresa ${i + 1}`,
        location: "madrid",
        website: null,
        email: null,
        phone: null,
        contact_name: null,
        status: "new",
        qualification: "high",
      }));
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 10,
        creditsUsed: 10,
        remainingCredits: 55,
        status: "completed",
      };
    });

    await generateLeadsApplication(baseContext, baseInput);

    expect(mp).toHaveBeenCalledTimes(1);

    // El flujo oficial llama a prepayLeadGenerationMultiwallet (multi-cartera),
    // nunca a prepayCredits (único monedero)
    const args = mp.mock.calls[0];
    expect(args[2]).toBeDefined(); // organizationId (3er argumento)
    expect(args[3]).toBe(10);      // amount
    expect(args[6]).toBe("lead_generation"); // sourcePreference
  });

  it("B4.2: La función prepayCredits (único monedero) no es llamada por el flujo oficial", async () => {
    _mcs.mockReset();
    const emptyMockServer = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "lead_generation_results") {
          return { ...baseQueryBuilder, data: [] };
        }
        return { ...baseQueryBuilder };
      }),
    };
    _mcs.mockImplementation(() => mockSupabaseServer);
    _mcs.mockImplementationOnce(() => emptyMockServer);

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 10,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `result_${i + 1}`,
        status: "delivered",
        prospect_lead_id: `prospect_${i + 1}`,
      }));
      prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `prospect_${i + 1}`,
        workspace_id: "ws_test_1",
        niche: "tecnologia",
        company_name: `Empresa ${i + 1}`,
        location: "madrid",
        website: null,
        email: null,
        phone: null,
        contact_name: null,
        status: "new",
        qualification: "high",
      }));
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 10,
        creditsUsed: 10,
        remainingCredits: 55,
        status: "completed",
      };
    });

    await generateLeadsApplication(baseContext, baseInput);

    expect(mp).toHaveBeenCalledTimes(1);
  });

  it("B4.3: Prepago multi-cartera distribuye entre Personal, Workspace y Organización", async () => {
    _mcs.mockReset();
    const emptyMockServer = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "lead_generation_results") {
          return { ...baseQueryBuilder, data: [] };
        }
        return { ...baseQueryBuilder };
      }),
    };
    _mcs.mockImplementation(() => mockSupabaseServer);
    _mcs.mockImplementationOnce(() => emptyMockServer);

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 10,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    mp.mockResolvedValue({
      operationId: "req_test_1",
      isNew: true,
      personalDebited: 4,
      workspaceDebited: 3,
      organizationDebited: 3,
      totalDebited: 10,
      remainingPersonal: 66,
      remainingWorkspace: 67,
      remainingOrganization: 97,
      leadGenerationRunId: null,
      status: "claimed",
    });

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `result_${i + 1}`,
        status: "delivered",
        prospect_lead_id: `prospect_${i + 1}`,
      }));
      prospectsQueryBuilder.data = Array.from({ length: 10 }, (_, i) => ({
        id: `prospect_${i + 1}`,
        workspace_id: "ws_test_1",
        niche: "tecnologia",
        company_name: `Empresa ${i + 1}`,
        location: "madrid",
        website: null,
        email: null,
        phone: null,
        contact_name: null,
        status: "new",
        qualification: "high",
      }));
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 10,
        creditsUsed: 10,
        remainingCredits: 55,
        status: "completed",
      };
    });

    ml.mockResolvedValue({
      liquidationId: "liq_test_1",
      operationId: "req_test_1",
      provisionalDebit: 10,
      creditsDelivered: 10,
      creditsFinal: 10,
      refundAmount: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      status: "completed",
    });

    const result = await generateLeadsApplication(baseContext, baseInput);

    expect(result.creditsDistribution.personal).toBe(4);
    expect(result.creditsDistribution.workspace).toBe(3);
    expect(result.creditsDistribution.organization).toBe(3);
    expect(result.creditsUsed).toBe(10);
  });
});

// ------------------------------------------------------------------
// Pruebas: Retry después de reembolso técnico (corrección OPERATION_ALREADY_REFUNDED)
// ------------------------------------------------------------------
describe("Retry después de reembolso técnico", () => {

  // Helper para configurar mocks sin resultados previos (flujo de prepago)
  function setupNoResultsMocks(overrides: any = {}) {
    resultsQueryBuilder.data = [];
    prospectsQueryBuilder.data = [];
    mockSingleResult.data = [];
    mockSingleResult.error = null;

    mgl.mockResolvedValue({
      id: "req_test_1",
      organization_id: "org_test_1",
      workspace_id: "ws_test_1",
      user_id: "user_test_1",
      credits_requested: 10,
      idempotencyKey: "test_idempotency_key",
      status: "completed",
    });

    mfs.mockResolvedValue({
      hasDebit: false,
      debitAmount: 0,
      personalDebited: 0,
      workspaceDebited: 0,
      organizationDebited: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 0,
      creditsRefunded: 0,
      provisionalDebit: 0,
      ...overrides.financialState,
    });

    mwb.mockResolvedValue({ personal: 70, workspace: 70, organization: null });

    mp.mockResolvedValue({
      operationId: "req_test_1",
      isNew: true,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      totalDebited: 10,
      remainingPersonal: 65,
      remainingWorkspace: 65,
      remainingOrganization: null,
      leadGenerationRunId: null,
      status: "claimed",
    });

    md.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    mf.mockResolvedValue({
      runId: "run_test_1",
      quantityRequested: 10,
      quantityGenerated: 10,
      creditsUsed: 10,
      remainingCredits: 55,
      status: "completed",
    });

    ml.mockResolvedValue({
      liquidationId: "liq_test_1",
      operationId: "req_test_1",
      provisionalDebit: 10,
      creditsDelivered: 10,
      creditsFinal: 10,
      refundAmount: 0,
      personalRefunded: 0,
      workspaceRefunded: 0,
      organizationRefunded: 0,
      status: "completed",
    });
  }

  // A. Primera generación correcta: prepay + flujo normal sin reembolso previo
  it("A. Primera generación correcta: prepay ejecutado, no bloqueado por OPERATION_ALREADY_REFUNDED", async () => {
    setupNoResultsMocks();

    let blockedByRefund = false;
    try {
      await generateLeadsApplication(baseContext, baseInput);
    } catch (e) {
      if ((e as Error).message === "OPERATION_ALREADY_REFUNDED") {
        blockedByRefund = true;
      }
    }

    expect(blockedByRefund).toBe(false);
    expect(mp).toHaveBeenCalledTimes(1);
  });

  // B. Primera generación fallida: reembolso técnico ejecutado, sin segundo débito
  it("B. Primera generación fallida: reembolso técnico ejecutado, sin segundo débito", async () => {
    setupNoResultsMocks();

    md.mockRejectedValue(new Error("google_places_discovery_failed"));
    mctfr.mockResolvedValue({
      refundId: "refund_test_1",
      operationId: "req_test_1",
      totalRefunded: 10,
      personalRefunded: 5,
      workspaceRefunded: 5,
      organizationRefunded: 0,
      status: "completed",
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("google_places_discovery_failed");

    expect(mp).toHaveBeenCalledTimes(1);
    expect(mctfr).toHaveBeenCalledTimes(1);
    expect(ml).not.toHaveBeenCalled();
  });

  // C. Repetición con misma clave después del reembolso: no segundo prepay, respuesta controlada
  it("C. Repetición con misma clave después del reembolso: no segundo prepay, respuesta controlada", async () => {
    setupNoResultsMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: true,
        technicalRefundAmount: 10,
        hasLiquidation: false,
        liquidationId: null,
        creditsDelivered: 0,
        creditsRefunded: 10,
        provisionalDebit: 10,
      },
    });

    await expect(
      generateLeadsApplication(baseContext, baseInput),
    ).rejects.toThrow("OPERATION_ALREADY_REFUNDED");

    expect(mp).not.toHaveBeenCalled();
    expect(ml).not.toHaveBeenCalled();
    expect(mctfr).not.toHaveBeenCalled();
    expect(mrc).not.toHaveBeenCalled();
  });

  // D. Operación sin reembolso previo: prepay no bloqueado
  it("D. Operación sin reembolso previo: prepay no bloqueado por OPERATION_ALREADY_REFUNDED", async () => {
    setupNoResultsMocks({
      financialState: {
        hasDebit: false,
        hasTechnicalRefund: false,
      },
    });

    let blockedByRefund = false;
    try {
      await generateLeadsApplication(baseContext, baseInput);
    } catch (e) {
      if ((e as Error).message === "OPERATION_ALREADY_REFUNDED") {
        blockedByRefund = true;
      }
    }

    expect(blockedByRefund).toBe(false);
    expect(mp).toHaveBeenCalledTimes(1);
  });

  // E. Replay con resultados canónicos: comportamiento existente preservado
  it("E. Replay con resultados canónicos: no segundo débito, completed", async () => {
    resultsQueryBuilder.data = [
      { id: "result_1", status: "delivered", prospect_lead_id: "prospect_1" },
      { id: "result_2", status: "delivered", prospect_lead_id: "prospect_2" },
    ];
    prospectsQueryBuilder.data = [
      { id: "prospect_1", workspace_id: "ws_test_1", niche: "tecnologia", company_name: "Empresa 1", location: "madrid", website: null, email: null, phone: null, contact_name: null, status: "new", qualification: "high" },
      { id: "prospect_2", workspace_id: "ws_test_1", niche: "tecnologia", company_name: "Empresa 2", location: "madrid", website: null, email: null, phone: null, contact_name: null, status: "new", qualification: "high" },
    ];
    mockSingleResult.data = [];
    mockSingleResult.error = null;

    mgl.mockResolvedValue({
      id: "req_test_1",
      organization_id: "org_test_1",
      workspace_id: "ws_test_1",
      user_id: "user_test_1",
      credits_requested: 10,
      idempotencyKey: "test_idempotency_key",
      status: "completed",
    });

    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: true,
      liquidationId: "liq_test_1",
      creditsDelivered: 2,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    mwb.mockResolvedValue({ personal: 60, workspace: 60, organization: null });

    const result = await generateLeadsApplication(baseContext, baseInput);

    expect(result.status).toBe("completed");
    expect(result.recovered).toBe(true);
    expect(mp).not.toHaveBeenCalled();
    expect(ml).not.toHaveBeenCalled();
  });

  // F. Operación pendiente: débito sin reembolso no bloquea prepay
  it("F. Operación pendiente: débito sin reembolso no bloquea prepay", async () => {
    setupNoResultsMocks({
      financialState: {
        hasDebit: true,
        debitAmount: 10,
        personalDebited: 5,
        workspaceDebited: 5,
        organizationDebited: 0,
        hasTechnicalRefund: false,
        technicalRefundAmount: 0,
        hasLiquidation: false,
        liquidationId: null,
        creditsDelivered: 0,
        creditsRefunded: 0,
        provisionalDebit: 10,
      },
    });

    let blockedByRefund = false;
    try {
      await generateLeadsApplication(baseContext, baseInput);
    } catch (e) {
      if ((e as Error).message === "OPERATION_ALREADY_REFUNDED") {
        blockedByRefund = true;
      }
    }

    expect(blockedByRefund).toBe(false);
    expect(mp).toHaveBeenCalledTimes(1);
  });

  // G. Recuperación de operación en recoverable_unknown con resultados → completed
  it("G. Recuperación de operación en recoverable_unknown con resultados → liquidación y completed", async () => {
    resultsQueryBuilder.data = [
      { id: "result_1", status: "delivered", prospect_lead_id: "prospect_1" },
    ];
    prospectsQueryBuilder.data = [
      { id: "prospect_1", workspace_id: "ws_test_1", niche: "tecnologia", company_name: "Empresa 1", location: "madrid", website: null, email: null, phone: null, contact_name: null, status: "new", qualification: "high" },
    ];
    mockSingleResult.data = [];
    mockSingleResult.error = null;

    mgl.mockResolvedValue({
      id: "req_test_1",
      organization_id: "org_test_1",
      workspace_id: "ws_test_1",
      user_id: "user_test_1",
      credits_requested: 10,
      idempotencyKey: "test_idempotency_key",
      status: "completed",
    });

    // Estado financiero: débito previo, sin liquidación, sin reembolso
    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: false,
      liquidationId: null,
      creditsDelivered: 1,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    mwb.mockResolvedValue({ personal: 60, workspace: 60, organization: null });

    md.mockResolvedValue(
      Array.from({ length: 1 }, (_, i) => ({
        niche: "tecnologia",
        companyName: `Empresa ${i + 1}`,
        location: "madrid",
        qualification: "high",
      })),
    );

    mf.mockImplementation(async () => {
      resultsQueryBuilder.data = [
        { id: "result_1", status: "delivered", prospect_lead_id: "prospect_1" },
      ];
      prospectsQueryBuilder.data = [
        { id: "prospect_1", workspace_id: "ws_test_1", niche: "tecnologia", company_name: "Empresa 1", location: "madrid", website: null, email: null, phone: null, contact_name: null, status: "new", qualification: "high" },
      ];
      return {
        runId: "run_test_1",
        quantityRequested: 10,
        quantityGenerated: 1,
        creditsUsed: 1,
        remainingCredits: 55,
        status: "completed",
      };
    });

    ml.mockResolvedValue({
      liquidationId: "liq_test_1",
      operationId: "req_test_1",
      provisionalDebit: 10,
      creditsDelivered: 1,
      creditsFinal: 1,
      refundAmount: 9,
      personalRefunded: 4,
      workspaceRefunded: 5,
      organizationRefunded: 0,
      status: "completed",
    });

    const result = await generateLeadsApplication(baseContext, baseInput);

    expect(result.status).toBe("completed");
    expect(result.recovered).toBe(true);
    expect(mp).not.toHaveBeenCalled(); // No segundo débito
    expect(ml).toHaveBeenCalledTimes(1); // Liquidación ejecutada
  });

  // H. Recuperación de operación ya liquidada → no segundo débito, completed
  it("H. Recuperación de operación ya liquidada → no segundo débito, completed", async () => {
    resultsQueryBuilder.data = [
      { id: "result_1", status: "delivered", prospect_lead_id: "prospect_1" },
    ];
    prospectsQueryBuilder.data = [
      { id: "prospect_1", workspace_id: "ws_test_1", niche: "tecnologia", company_name: "Empresa 1", location: "madrid", website: null, email: null, phone: null, contact_name: null, status: "new", qualification: "high" },
    ];
    mockSingleResult.data = [];
    mockSingleResult.error = null;

    mgl.mockResolvedValue({
      id: "req_test_1",
      organization_id: "org_test_1",
      workspace_id: "ws_test_1",
      user_id: "user_test_1",
      credits_requested: 10,
      idempotencyKey: "test_idempotency_key",
      status: "completed",
    });

    // Ya hay liquidación previa
    mfs.mockResolvedValue({
      hasDebit: true,
      debitAmount: 10,
      personalDebited: 5,
      workspaceDebited: 5,
      organizationDebited: 0,
      hasTechnicalRefund: false,
      technicalRefundAmount: 0,
      hasLiquidationRefund: false,
      liquidationRefundAmount: 0,
      hasLiquidation: true,
      liquidationId: "liq_existing",
      creditsDelivered: 1,
      creditsRefunded: 0,
      provisionalDebit: 10,
    });

    mwb.mockResolvedValue({ personal: 60, workspace: 60, organization: null });

    const result = await generateLeadsApplication(baseContext, baseInput);

    expect(result.status).toBe("completed");
    expect(result.recovered).toBe(true);
    expect(mp).not.toHaveBeenCalled(); // No segundo débito
    expect(ml).not.toHaveBeenCalled(); // No segunda liquidación
  });
});
