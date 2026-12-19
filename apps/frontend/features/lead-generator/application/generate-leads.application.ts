import type { ServerContext } from "@/core/context/server-context";
import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import {
  toDomainQualification,
} from "@/core/domain/lead/lead.qualification-converter";
import {
  createLeadGenerationRequest,
  getFinancialState,
  getLeadGenerationRequestById,
  getWalletBalances,
  prepayLeadGenerationMultiwallet,
  finalizeLeadGeneration,
  liquidateLeadGeneration,
  confirmTechnicalFailureAndRefund,
  recoverLeadGeneration,
} from "../repositories/lead-generation.repository";
import {
  discoverLeads,
} from "./discover-leads.application";
import {
  mapDiscoveredLeadsToGenerated,
  mapGeneratedLeadsToFinalized,
} from "../mappers/lead.mapper";
import type {
  GenerateLeadsRequest,
} from "../services/generate-leads.service";
import type {
  GeneratedLeadDTO,
} from "../dto/generated-lead.dto";
/**
 * Recupera exclusivamente los prospectos canónicos enlazados
 * a los resultados de una solicitud.
 *
 * No reconstruye registros a partir de los datos de la petición
 * ni permite devolver resultados sin prospecto asociado.
 */
async function loadCanonicalGeneratedLeads(
  requestId: string,
  workspaceId: string,
): Promise<GeneratedLeadDTO[]> {
  const supabase = await createSupabaseServerClient();
  const {
    data: resultRows,
    error: resultsError,
  } = await supabase
    .from("lead_generation_results")
    .select(
      "id, company_name, qualification, status, prospect_lead_id"
    )
    .eq("request_id", requestId);
  if (resultsError) {
    throw resultsError;
  }
  const rows = resultRows ?? [];
  if (rows.length === 0) {
    return [];
  }
  if (rows.some((row) => row.status !== "delivered")) {
    throw new Error("LEAD_GENERATION_RESULTS_NOT_CANONICAL");
  }
  const prospectIds = rows.map((row) => row.prospect_lead_id);
  if (
    prospectIds.some((id) => !id) ||
    new Set(prospectIds).size !== prospectIds.length
  ) {
    throw new Error("LEAD_GENERATION_RESULTS_NOT_CANONICAL");
  }
  const {
    data: prospects,
    error: prospectsError,
  } = await supabase
    .from("prospect_leads")
    .select(
      "id, workspace_id, niche, company_name, contact_name, location, website, email, phone, qualification"
    )
    .eq("workspace_id", workspaceId)
    .in("id", prospectIds);
  if (prospectsError) {
    throw prospectsError;
  }
  const prospectById = new Map<string, any>();
  for (const prospect of prospects ?? []) {
    prospectById.set(prospect.id, prospect);
  }
  return rows.map((result) => {
    const prospect = prospectById.get(result.prospect_lead_id);
    if (
      !prospect ||
      prospect.workspace_id !== workspaceId
    ) {
      throw new Error("LEAD_GENERATION_RESULTS_NOT_CANONICAL");
    }
    return {
      companyName:
        prospect.company_name ??
        result.company_name ??
        "",
      niche: prospect.niche,
      location: prospect.location ?? "",
      website: prospect.website ?? "",
      email: prospect.email ?? "",
      phone: prospect.phone ?? "",
      name: prospect.contact_name ?? undefined,
      qualification: toDomainQualification(
        prospect.qualification ?? result.qualification
      ),
    };
  });
}
function calculateRemainingCredits(
  prepayResult: Awaited<
    ReturnType<typeof prepayLeadGenerationMultiwallet>
  >,
  liquidationResult: Awaited<
    ReturnType<typeof liquidateLeadGeneration>
  >,
) {
  return {
    personal:
      prepayResult.remainingPersonal +
      liquidationResult.personalRefunded,
    workspace:
      prepayResult.remainingWorkspace +
      liquidationResult.workspaceRefunded,
    organization:
      prepayResult.remainingOrganization !== null
        ? prepayResult.remainingOrganization +
          liquidationResult.organizationRefunded
        : null,
  };
}
async function resolverTenantId(
  workspaceId: string,
  userId: string,
): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const {
    data,
    error,
  } = await supabase
    .from("workspace_members")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();
  if (error || !data) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }
  return data.tenant_id;
}
async function resolverOrganizationId(
  workspaceId: string,
): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data,
    error,
  } = await supabase
    .from("workspaces")
    .select("organization_id")
    .eq("id", workspaceId)
    .single();
  if (error || !data) {
    return null;
  }
  return data.organization_id ?? null;
}
function classifyDiscoveryError(
  error: Error,
): "TECHNICAL_FAILURE" | "UNKNOWN" | "VALID_EMPTY" {
  const message = error.message?.toLowerCase() ?? "";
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
  return "UNKNOWN";
}
export async function generateLeadsApplication(
  context: ServerContext,
  input: GenerateLeadsRequest,
) {
  if (!input.niche?.trim()) {
    throw new Error("INVALID_NICHE");
  }
  if (!input.location?.trim()) {
    throw new Error("INVALID_LOCATION");
  }
  if (
    !Number.isInteger(input.quantity) ||
    input.quantity <= 0
  ) {
    throw new Error("INVALID_QUANTITY");
  }
  let prepayResult: Awaited<
    ReturnType<typeof prepayLeadGenerationMultiwallet>
  > | null = null;
  let technicalFailureRefunded = false;
  try {
    const tenantId = await resolverTenantId(
      context.workspaceId,
      context.userId,
    );
    const organizationId = await resolverOrganizationId(
      context.workspaceId,
    );
    const requestId = context.requestId;
    const operationId = requestId;
    const idempotencyKey =
      `lead_generation:${requestId}:${tenantId}:${context.workspaceId}:${context.userId}`;
    /*
     * Paso 2: crear u obtener la solicitud idempotente.
     * Se ejecuta antes del prepago para permitir replay
     * sin segundo débito si ya existen resultados.
     */
    const requestResult = await createLeadGenerationRequest(
      organizationId,
      context.workspaceId,
      context.userId,
      input.quantity,
      idempotencyKey,
    );
    const supabaseServer = await createSupabaseServerClient();
    /*
     * Paso 3: comprobar si ya existen resultados ANTES del prepago.
     * Un error de consulta detiene el flujo.
     */
    const {
      data: existingResults,
      error: resultsError,
    } = await supabaseServer
      .from("lead_generation_results")
      .select("id, status, prospect_lead_id")
      .eq("request_id", requestResult);
    if (resultsError) {
      throw resultsError;
    }
    /*
     * Replay: recuperar los prospectos originales.
     * No se ejecuta prepago: los créditos ya fueron debitados
     * en la operación original.
     * Primero se verifica el estado financiero para distinguir
     * entre operación completada, reembolsada o en estado contradictorio.
     */
    if (existingResults && existingResults.length > 0) {
      // 1. Verificar identidad de la solicitud
      const requestIdentity = await getLeadGenerationRequestById(
        requestResult,
        context.userId,
        context.workspaceId,
        organizationId,
      );
      if (!requestIdentity) {
        throw new Error("REQUEST_IDENTITY_MISMATCH");
      }

      // 2. Cargar resultados canónicos
      const canonicalLeads = await loadCanonicalGeneratedLeads(
        requestResult,
        context.workspaceId,
      );
      if (canonicalLeads.length !== existingResults.length) {
        throw new Error("LEAD_GENERATION_RESULTS_NOT_CANONICAL");
      }

      // 3. Consultar estado financiero
      const financialState = await getFinancialState(
        operationId,
        context.userId,
      );
      const walletBalances = await getWalletBalances(
        context.userId,
        context.workspaceId,
        organizationId,
      );

      // Caso A: Reembolso técnico existente → error terminal
      if (financialState.hasTechnicalRefund) {
        throw new Error("OPERATION_ALREADY_REFUNDED");
      }

      // Caso B/E: Liquidación existente (completa o parcial con reembolso de liquidación)
      if (financialState.hasLiquidation) {
        if (financialState.creditsDelivered !== canonicalLeads.length) {
          throw new Error("LIQUIDATION_RESULTS_MISMATCH");
        }
        return {
          runId: operationId,
          quantityRequested: input.quantity,
          quantityGenerated: canonicalLeads.length,
          creditsUsed:
            financialState.provisionalDebit - financialState.creditsRefunded,
          status: "completed",
          leads: canonicalLeads,
          creditsDistribution: {
            personal: financialState.personalDebited,
            workspace: financialState.workspaceDebited,
            organization: financialState.organizationDebited,
          },
          refundDistribution: {
            personal: financialState.personalRefunded,
            workspace: financialState.workspaceRefunded,
            organization: financialState.organizationRefunded,
          },
          refundAmount:
            financialState.technicalRefundAmount +
            financialState.liquidationRefundAmount,
          chargeableCount:
            financialState.provisionalDebit - financialState.creditsRefunded,
          remainingCredits: walletBalances,
          tenantId,
          recovered: true,
        };
      }

      // Caso C: Débito existente, sin liquidación, sin reembolso → liquidar
      if (
        financialState.hasDebit &&
        !financialState.hasTechnicalRefund &&
        !financialState.hasLiquidation
      ) {
        const liquidationResult = await liquidateLeadGeneration({
          operationId,
          userId: context.userId,
          workspaceId: context.workspaceId,
          leadsDelivered: canonicalLeads.length,
        });
        return {
          runId: operationId,
          quantityRequested: input.quantity,
          quantityGenerated: canonicalLeads.length,
          creditsUsed: liquidationResult.creditsFinal,
          status: "completed",
          leads: canonicalLeads,
          creditsDistribution: {
            personal: financialState.personalDebited,
            workspace: financialState.workspaceDebited,
            organization: financialState.organizationDebited,
          },
          refundDistribution: {
            personal: liquidationResult.personalRefunded,
            workspace: liquidationResult.workspaceRefunded,
            organization: liquidationResult.organizationRefunded,
          },
          refundAmount: liquidationResult.refundAmount,
          chargeableCount: liquidationResult.creditsFinal,
          remainingCredits: {
            personal: walletBalances.personal,
            workspace: walletBalances.workspace,
            organization: walletBalances.organization,
          },
          tenantId,
          recovered: true,
        };
      }

      // Caso D: Resultados sin débito → anomalía
      if (!financialState.hasDebit) {
        throw new Error("RESULTS_WITHOUT_DEBIT");
      }

      // Caso F: Estado contradictorio
      throw new Error("FINANCIAL_STATE_CONTRADICTION");
    }
    /*
     * Paso 3b: verificar estado financiero antes del prepago.
     * Si existe un reembolso técnico confirmado sin resultados canónicos,
     * impedir un segundo prepay y retornar una respuesta controlada.
     */
    const financialStateBeforePrepay = await getFinancialState(
      operationId,
      context.userId,
    );

    if (financialStateBeforePrepay.hasTechnicalRefund) {
      throw new Error("OPERATION_ALREADY_REFUNDED");
    }

    /*
     * Paso 1: prepago atómico multi-cartera.
     * Se conserva la prioridad Personal → Workspace → Organización.
     * Solo se ejecuta si no existen resultados previos.
     */
    prepayResult = await prepayLeadGenerationMultiwallet(
      context.userId,
      context.workspaceId,
      organizationId,
      input.quantity,
      idempotencyKey,
      operationId,
      "lead_generation",
      input.niche,
      input.location,
    );
    if (prepayResult.operationId !== operationId) {
      throw new Error("LEAD_GENERATION_OPERATION_MISMATCH");
    }
    /*
     * Si la operación ya está asociada a un run pero no hay
     * resultados, no se debe iniciar otro descubrimiento.
     */
    if (prepayResult.leadGenerationRunId) {
      throw new Error("PREPAY_ALREADY_USED");
    }
    /*
     * Paso 4: descubrimiento.
     */
    let discovered: any[] = [];
    let discoveryError: Error | null = null;
    try {
      discovered = await discoverLeads({
        niche: input.niche,
        location: input.location,
        limit: input.quantity,
      });
    } catch (error) {
      discoveryError = error as Error;
    }
    if (discoveryError) {
      const classification = classifyDiscoveryError(discoveryError);
      if (classification === "TECHNICAL_FAILURE") {
        await confirmTechnicalFailureAndRefund({
          operationId: prepayResult.operationId,
          userId: context.userId,
          reason: "technical_failure",
        });
        technicalFailureRefunded = true;
      }
      throw discoveryError;
    }
    const generated = mapDiscoveredLeadsToGenerated(
      discovered,
      input.niche,
    );
    const finalizedLeads = mapGeneratedLeadsToFinalized(
      generated,
    );
    /*
     * Paso 5: persistencia canónica.
     *
     * La RPC crea los prospectos y enlaza los resultados.
     * No se insertan resultados directamente desde el frontend.
     */
    const result = await finalizeLeadGeneration({
      workspaceId: context.workspaceId,
      userId: context.userId,
      tenantId,
      niche: input.niche,
      location: input.location,
      quantityRequested: input.quantity,
      leads: finalizedLeads,
      idempotencyKey,
      operationId: prepayResult.operationId,
      prepaid: true,
    });
    /*
     * Paso 6: verificar y recuperar los registros persistidos.
     */
    const canonicalLeads = await loadCanonicalGeneratedLeads(
      requestResult,
      context.workspaceId,
    );
    if (
      canonicalLeads.length !== result.quantityGenerated ||
      canonicalLeads.length !== discovered.length
    ) {
      throw new Error("LEAD_GENERATION_PERSISTENCE_MISMATCH");
    }
    /*
     * Paso 7: liquidar únicamente después de verificar
     * la persistencia canónica.
     */
    const liquidationResult = await liquidateLeadGeneration({
      operationId: prepayResult.operationId,
      userId: context.userId,
      workspaceId: context.workspaceId,
      leadsDelivered: canonicalLeads.length,
    });
    return {
      runId: result.runId,
      quantityRequested: result.quantityRequested,
      quantityGenerated: canonicalLeads.length,
      creditsUsed: liquidationResult.creditsFinal,
      remainingCredits: calculateRemainingCredits(
        prepayResult,
        liquidationResult,
      ),
      status: result.status,
      leads: canonicalLeads,
      chargeableCount: liquidationResult.creditsFinal,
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
      tenantId,
    };
  } catch (finalizeError) {
    /*
     * Recuperación post-débito.
     * No se realiza un segundo débito ni un reembolso
     * independiente desde este bloque.
     */
    if (prepayResult && !technicalFailureRefunded) {
      try {
        await recoverLeadGeneration({
          operationId: prepayResult.operationId,
          userId: context.userId,
        });
      } catch (recoverError) {
        // Se conserva el error original.
      }
    }
    throw finalizeError;
  }
}