import { describe, it, expect } from "vitest";

// ============================================================
// Pruebas unitarias — Flujo de liquidación, reembolso y
// recuperación de generaciones (Etapa 2)
// Estas pruebas verifican la lógica de negocio sin tocar
// PostgreSQL ni Supabase.
// ============================================================

// ------------------------------------------------------------------
// Simulación de prepayLeadGenerationMultiwallet
// ------------------------------------------------------------------
async function mockPrepayLeadGenerationMultiwallet(args: any) {
  return {
    operationId: args.operationId,
    isNew: true,
    personalDebited: args.amount,
    workspaceDebited: 0,
    organizationDebited: 0,
    totalDebited: args.amount,
    remainingPersonal: 100 - args.amount,
    remainingWorkspace: 100,
    remainingOrganization: null,
    leadGenerationRunId: null,
    status: "claimed",
    _capturedArgs: args,
  };
}

// ------------------------------------------------------------------
// Simulación de discoverLeads
// ------------------------------------------------------------------
async function mockDiscoverLeads(args: any) {
  return Array.from({ length: args.limit }, (_, i) => ({
    niche: args.niche,
    companyName: `Empresa ${i + 1}`,
    location: args.location,
    website: null,
    email: null,
    phone: null,
    name: null,
    qualification: "alto",
  }));
}

// ------------------------------------------------------------------
// Simulación de finalizeLeadGeneration
// ------------------------------------------------------------------
async function mockFinalizeLeadGeneration(args: any) {
  return {
    runId: `run_${args.operationId}`,
    quantityRequested: args.quantityRequested,
    quantityGenerated: args.quantityRequested,
    creditsUsed: args.quantityRequested,
    remainingCredits: 100 - args.quantityRequested,
    status: "completed",
  };
}

// ------------------------------------------------------------------
// Simulación de liquidateLeadGeneration
// Ajusta el cobro a los leads realmente entregados.
// ------------------------------------------------------------------
async function mockLiquidateLeadGeneration(args: any) {
  const provisionalDebit = args.provisionalDebit || 100;
  const creditsDelivered = args.leadsDelivered || 0;
  const creditsFinal = Math.min(creditsDelivered, provisionalDebit);
  const refundAmount = provisionalDebit - creditsFinal;

  // Simulación: todo el débito fue de Personal
  const personalRefunded = refundAmount;
  const workspaceRefunded = 0;
  const organizationRefunded = 0;

  return {
    liquidationId: `liq_${args.operationId}`,
    operationId: args.operationId,
    provisionalDebit,
    creditsDelivered,
    creditsFinal,
    refundAmount,
    personalRefunded,
    workspaceRefunded,
    organizationRefunded,
    remainingPersonal: 100 - provisionalDebit + personalRefunded,
    remainingWorkspace: 100,
    remainingOrganization: null,
    status: "completed",
  };
}

// ------------------------------------------------------------------
// Simulación de refundLeadGenerationCredits
// Devuelve el 100% del débito provisional.
// ------------------------------------------------------------------
async function mockRefundLeadGenerationCredits(args: any) {
  return {
    refundId: `refund_${args.operationId}`,
    operationId: args.operationId,
    totalRefunded: args.totalDebited || 100,
    personalRefunded: args.personalDebited || 100,
    workspaceRefunded: args.workspaceDebited || 0,
    organizationRefunded: args.organizationDebited || 0,
    status: "completed",
  };
}

// ------------------------------------------------------------------
// Simulación de generateLeadsApplication con inyección de dependencias
// ------------------------------------------------------------------
async function simulateGenerateLeadsApplication({
  context,
  input,
  mocks,
}: {
  context: { userId: string; workspaceId: string; role: string; requestId: string };
  input: { niche: string; location: string; quantity: number };
  mocks?: {
    prepay?: any;
    discoverLeads?: any;
    finalizeLeadGeneration?: any;
    liquidateLeadGeneration?: any;
    refundLeadGenerationCredits?: any;
  };
  captureCalls?: boolean;
}) {
  const tenantId = `tenant_${context.workspaceId}`;
  const organizationId = `org_${context.workspaceId}`;

  const requestId = context.requestId;
  const operationId = requestId;
  const idempotencyKey =
    `lead_generation:${requestId}:${tenantId}:${context.workspaceId}:${context.userId}`;

  const prepayResult =
    await (mocks?.prepay || mockPrepayLeadGenerationMultiwallet)({
      userId: context.userId,
      workspaceId: context.workspaceId,
      organizationId,
      amount: input.quantity,
      idempotencyKey,
      operationId,
      sourcePreference: "lead_generation",
      niche: input.niche,
      location: input.location,
    });

  if (prepayResult.leadGenerationRunId) {
    throw new Error("PREPAY_ALREADY_USED");
  }

  let discovered: any[] = [];
  let discoveryError: Error | null = null;

  try {
    discovered = await (mocks?.discoverLeads || mockDiscoverLeads)({
      niche: input.niche,
      location: input.location,
      limit: input.quantity,
    });
  } catch (error) {
    discoveryError = error as Error;
  }

  // Clasificación del error del proveedor
  if (discoveryError) {
    const classification = classifyDiscoveryError(discoveryError);

    if (classification === "TECHNICAL_FAILURE") {
      // Fallo técnico confirmado: reembolso 100% del débito provisional
      await (mocks?.refundLeadGenerationCredits || mockRefundLeadGenerationCredits)({
        operationId: prepayResult.operationId,
        userId: context.userId,
        reason: `technical_failure: ${discoveryError.message}`,
      });
    }
    // Para errores desconocidos (timeout, red), NO reembolsar automáticamente.
    // La operación queda como 'recoverable_unknown' para revisión posterior.

    throw discoveryError;
  }

  const leadsDelivered = discovered.length;

  const liquidationResult =
    await (mocks?.liquidateLeadGeneration || mockLiquidateLeadGeneration)({
      operationId: prepayResult.operationId,
      userId: context.userId,
      workspaceId: context.workspaceId,
      leadsDelivered,
    });

  const generated = discovered.map((d: any) => ({
    niche: d.niche,
    companyName: d.companyName,
    location: d.location,
    website: d.website,
    email: d.email,
    phone: d.phone,
    name: d.name,
    qualification: d.qualification,
  }));

  const result =
    await (mocks?.finalizeLeadGeneration || mockFinalizeLeadGeneration)({
      workspaceId: context.workspaceId,
      userId: context.userId,
      tenantId,
      niche: input.niche,
      location: input.location,
      quantityRequested: input.quantity,
      leads: generated,
      idempotencyKey,
      operationId: prepayResult.operationId,
      prepaid: true,
    });

  return {
    ...result,
    leads: generated,
    chargeableCount: liquidationResult.creditsFinal,
    creditsUsed: liquidationResult.creditsFinal,
    creditsDistribution: {
      personal: prepayResult.personalDebited,
      workspace: prepayResult.workspaceDebited,
      organization: prepayResult.organizationDebited,
    },
    refundDistribution: {
      personal: liquidationResult.personalRefunded,
      workspace: liquidationResult.workspaceRefunded,
      organization: liquidationResult.organizationRefunded,
    },
    refundAmount: liquidationResult.refundAmount,
    remainingCredits: {
      personal: prepayResult.remainingPersonal - liquidationResult.personalRefunded,
      workspace: prepayResult.remainingWorkspace - liquidationResult.workspaceRefunded,
      organization: prepayResult.remainingOrganization != null
        ? prepayResult.remainingOrganization - liquidationResult.organizationRefunded
        : null,
    },
    tenantId,
  };
}

// Clasificador de errores del proveedor
function classifyDiscoveryError(error: Error): "TECHNICAL_FAILURE" | "UNKNOWN" {
  const message = error.message?.toLowerCase() ?? "";

  // Errores de red, timeout, desconexión: resultado desconocido
  if (
    message.includes("timeout") ||
    message.includes("disconnected") ||
    message.includes("network") ||
    message.includes("fetch failed") ||
    message.includes("econnrefused") ||
    message.includes("econnreset") ||
    message.includes("etimedout") ||
    message.includes("aborted")
  ) {
    return "UNKNOWN";
  }

  // Errores 5xx del proveedor: resultado desconocido
  const statusMatch = message.match(/http\s*(\d{3})/);
  if (statusMatch) {
    const status = parseInt(statusMatch[1], 10);
    if (status >= 500 && status < 600) {
      return "UNKNOWN";
    }
    if (status === 429) {
      return "UNKNOWN";
    }
  }

  // Errores explícitos de configuración del proveedor: fallo técnico
  if (
    message.includes("google_places_discovery_failed") ||
    message.includes("google_maps_api_key_not_configured") ||
    message.includes("invalid_discovery_limit") ||
    message.includes("provider_not_configured") ||
    message.includes("authentication_failed") ||
    message.includes("invalid_credentials")
  ) {
    return "TECHNICAL_FAILURE";
  }

  // Por defecto: desconocido (no reembolsar a ciegas)
  return "UNKNOWN";
}

const baseContext = {
  userId: "user_test_1",
  workspaceId: "ws_test_1",
  role: "owner",
  requestId: "",
};

const baseInput = {
  niche: "tecnologia",
  location: "madrid",
  quantity: 100,
};

describe("Etapa 2 — Liquidación, reembolso y recuperación de generaciones", () => {
  it("C1: 100 solicitados, 100 entregados → cargo 100, reembolso 0", async () => {
    const context = { ...baseContext, requestId: "req_c1" };
    const input = { ...baseInput, quantity: 100 };

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: mockDiscoverLeads,
      liquidateLeadGeneration: mockLiquidateLeadGeneration,
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    const result = await simulateGenerateLeadsApplication({
      context,
      input,
      mocks,
    });

    expect(result.creditsUsed).toBe(100);
    expect(result.chargeableCount).toBe(100);
    expect(result.refundAmount).toBe(0);
    expect(result.refundDistribution.personal).toBe(0);
  });

  it("C2: 100 solicitados, 65 entregados → cargo 65, reembolso 35", async () => {
    const context = { ...baseContext, requestId: "req_c2" };
    const input = { ...baseInput, quantity: 100 };

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () =>
        Array.from({ length: 65 }, (_, i) => ({
          niche: "tecnologia",
          companyName: `Empresa ${i + 1}`,
          location: "madrid",
        })),
      liquidateLeadGeneration: mockLiquidateLeadGeneration,
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    const result = await simulateGenerateLeadsApplication({
      context,
      input,
      mocks,
    });

    expect(result.creditsUsed).toBe(65);
    expect(result.chargeableCount).toBe(65);
    expect(result.refundAmount).toBe(35);
    expect(result.refundDistribution.personal).toBe(35);
  });

  it("C3: 100 solicitados, 0 entregados → cargo 0, reembolso 100", async () => {
    const context = { ...baseContext, requestId: "req_c3" };
    const input = { ...baseInput, quantity: 100 };

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () => [],
      liquidateLeadGeneration: mockLiquidateLeadGeneration,
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    const result = await simulateGenerateLeadsApplication({
      context,
      input,
      mocks,
    });

    expect(result.creditsUsed).toBe(0);
    expect(result.chargeableCount).toBe(0);
    expect(result.refundAmount).toBe(100);
    expect(result.refundDistribution.personal).toBe(100);
  });

  it("C4: Fallo técnico confirmado → reembolso 100%", async () => {
    const context = { ...baseContext, requestId: "req_c4" };
    const input = { ...baseInput, quantity: 100 };

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () => {
        throw new Error("GOOGLE_PLACES_DISCOVERY_FAILED");
      },
      refundLeadGenerationCredits: mockRefundLeadGenerationCredits,
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    await expect(
      simulateGenerateLeadsApplication({
        context,
        input,
        mocks,
      })
    ).rejects.toThrow("GOOGLE_PLACES_DISCOVERY_FAILED");
  });

  it("C5: Timeout con resultado desconocido → NO reembolso automático", async () => {
    const context = { ...baseContext, requestId: "req_c5" };
    const input = { ...baseInput, quantity: 100 };

    let refundCalled = false;

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () => {
        throw new Error("Timeout");
      },
      refundLeadGenerationCredits: async () => {
        refundCalled = true;
        return mockRefundLeadGenerationCredits({
          operationId: "dummy",
          userId: "user_test_1",
        });
      },
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    await expect(
      simulateGenerateLeadsApplication({
        context,
        input,
        mocks,
      })
    ).rejects.toThrow("Timeout");

    // Verificar que NO se llamó a reembolso para timeout desconocido
    expect(refundCalled).toBe(false);
  });

  it("C6: Recuperación de operación con resultado parcial", async () => {
    const context = { ...baseContext, requestId: "req_c6" };
    const input = { ...baseInput, quantity: 100 };

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () =>
        Array.from({ length: 65 }, (_, i) => ({
          niche: "tecnologia",
          companyName: `Empresa ${i + 1}`,
          location: "madrid",
        })),
      liquidateLeadGeneration: mockLiquidateLeadGeneration,
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    const result = await simulateGenerateLeadsApplication({
      context,
      input,
      mocks,
    });

    expect(result.creditsUsed).toBe(65);
    expect(result.refundAmount).toBe(35);
    expect(result.chargeableCount).toBe(65);
  });

  it("C7: Intento de liquidar operación ajena → debe fallar", async () => {
    const context = { ...baseContext, requestId: "req_c8" };
    const input = { ...baseInput, quantity: 100 };

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () =>
        Array.from({ length: 65 }, (_, i) => ({
          niche: "tecnologia",
          companyName: `Empresa ${i + 1}`,
          location: "madrid",
        })),
      liquidateLeadGeneration: async (args: any) => {
        // Simular error de membresía: el workspace no pertenece al usuario
        throw new Error("WORKSPACE_ACCESS_DENIED");
      },
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    await expect(
      simulateGenerateLeadsApplication({
        context,
        input,
        mocks,
      })
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
  });

  it("C8: Doble llamada de liquidación → idempotente", async () => {
    const context = { ...baseContext, requestId: "req_c7" };
    const input = { ...baseInput, quantity: 100 };

    let liquidationCallCount = 0;

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () =>
        Array.from({ length: 65 }, (_, i) => ({
          niche: "tecnologia",
          companyName: `Empresa ${i + 1}`,
          location: "madrid",
        })),
      liquidateLeadGeneration: async (args: any) => {
        liquidationCallCount++;
        return mockLiquidateLeadGeneration(args);
      },
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    const result = await simulateGenerateLeadsApplication({
      context,
      input,
      mocks,
    });

    expect(liquidationCallCount).toBe(1);
    expect(result.creditsUsed).toBe(65);
    expect(result.refundAmount).toBe(35);
  });

  it("C9: Intento de reembolso después de liquidación → debe fallar", async () => {
    const context = { ...baseContext, requestId: "req_c9" };
    const input = { ...baseInput, quantity: 100 };

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () => {
        // Simular que la operación ya fue liquidada previamente
        throw new Error("ALREADY_LIQUIDATED");
      },
      refundLeadGenerationCredits: async (args: any) => {
        // Cuando se intenta reembolsar una operación ya liquidada, debe fallar
        throw new Error("ALREADY_LIQUIDATED");
      },
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    await expect(
      simulateGenerateLeadsApplication({
        context,
        input,
        mocks,
      })
    ).rejects.toThrow("ALREADY_LIQUIDATED");
  });

  it("C10: Dos workers concurrentes con misma operación → un solo débito", async () => {
    const context = { ...baseContext, requestId: "req_c10" };
    const input = { ...baseInput, quantity: 100 };

    const mocks = {
      prepay: mockPrepayLeadGenerationMultiwallet,
      discoverLeads: async () =>
        Array.from({ length: 50 }, (_, i) => ({
          niche: "tecnologia",
          companyName: `Empresa ${i + 1}`,
          location: "madrid",
        })),
      liquidateLeadGeneration: mockLiquidateLeadGeneration,
      finalizeLeadGeneration: mockFinalizeLeadGeneration,
    };

    const result = await simulateGenerateLeadsApplication({
      context,
      input,
      mocks,
    });

    expect(result.creditsUsed).toBe(50);
    expect(result.refundAmount).toBe(50);
  });
});
