import {
  createSupabaseAdmin,
} from "@/lib/supabase/admin";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  toPersistenceQualification,
} from "@/core/domain/lead/lead.qualification-converter";

import type {
  ConfirmTechnicalFailureAndRefundInput,
  ConfirmTechnicalFailureAndRefundResult,
} from "../dto/confirm-technical-failure-and-refund.dto";

import type {
  FinalizeLeadGenerationInput,
  FinalizeLeadGenerationResult,
} from "../dto/finalize-lead-generation.dto";

import type {
  LiquidateLeadGenerationInput,
  LiquidateLeadGenerationResult,
} from "../dto/liquidate-lead-generation.dto";

import type {
  RefundLeadGenerationCreditsInput,
  RefundLeadGenerationCreditsResult,
} from "../dto/refund-lead-generation.dto";

import type {
  RecoverLeadGenerationInput,
  RecoverLeadGenerationResult,
} from "../dto/recover-lead-generation.dto";

/* ============================================================================
   Tipos para lectura de estado financiero (Fase 2)
   ============================================================================ */

export interface CreditEventRow {
  id: string;
  wallet_type: string;
  wallet_id: string;
  user_id: string;
  type: string;
  amount: number;
  idempotency_key: string;
  source: string;
  operation_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface FinancialState {
  hasDebit: boolean;
  debitAmount: number;
  personalDebited: number;
  workspaceDebited: number;
  organizationDebited: number;
  personalRefunded: number;
  workspaceRefunded: number;
  organizationRefunded: number;
  hasTechnicalRefund: boolean;
  technicalRefundAmount: number;
  hasLiquidationRefund: boolean;
  liquidationRefundAmount: number;
  hasLiquidation: boolean;
  liquidationId: string | null;
  creditsDelivered: number;
  creditsRefunded: number;
  provisionalDebit: number;
}

export interface WalletBalances {
  personal: number | null;
  workspace: number | null;
  organization: number | null;
}

export interface LeadGenerationRequestIdentity {
  id: string;
  organization_id: string | null;
  workspace_id: string;
  user_id: string;
  credits_requested: number;
  idempotency_key: string;
  status: string;
}

/* ============================================================================
   Métodos de lectura de estado financiero y identidad (Fase 2)
   ============================================================================ */

export async function getLeadGenerationRequestById(
  requestId: string,
  userId: string,
  workspaceId: string,
  organizationId: string | null,
): Promise<LeadGenerationRequestIdentity | null> {
  const supabaseServer = await createSupabaseServerClient();

  const { data, error } = await supabaseServer
    .from("lead_generation_requests")
    .select(
      "id, organization_id, workspace_id, user_id, credits_requested, idempotency_key, status",
    )
    .eq("id", requestId)
    .single();

  if (error || !data) {
    return null;
  }

  // Verificar identidad exacta
  if (data.user_id !== userId || data.workspace_id !== workspaceId) {
    return null;
  }
  if (organizationId !== null && data.organization_id !== organizationId) {
    return null;
  }

  return {
    id: data.id,
    organization_id: data.organization_id,
    workspace_id: data.workspace_id,
    user_id: data.user_id,
    credits_requested: data.credits_requested,
    idempotency_key: data.idempotency_key,
    status: data.status,
  };
}

export async function getFinancialState(
  operationId: string,
  userId: string,
): Promise<FinancialState> {
  const supabaseServer = await createSupabaseServerClient();

  // Consultar todos los eventos de crédito de la operación
  const { data: events, error: eventsError } = await supabaseServer
    .from("credit_events")
    .select(
      "id, wallet_type, wallet_id, user_id, type, amount, idempotency_key, source, operation_id, metadata, created_at",
    )
    .eq("operation_id", operationId)
    .eq("user_id", userId);

  if (eventsError) {
    throw eventsError;
  }

  const eventRows = events ?? [];

  // Separar eventos por tipo
  const consumeEvents = eventRows.filter(
    (e) => e.type === "consume" && e.source === "lead_generation",
  );
  const technicalRefundEvents = eventRows.filter(
    (e) => e.type === "refund" && e.source === "lead_generation_refund",
  );
  const liquidationRefundEvents = eventRows.filter(
    (e) => e.type === "refund" && e.source === "lead_generation_liquidation",
  );

  const hasDebit = consumeEvents.length > 0;
  const debitAmount = consumeEvents.reduce(
    (sum, e) => sum + Math.abs(e.amount),
    0,
  );

  const personalDebited = consumeEvents
    .filter((e) => e.wallet_type === "personal")
    .reduce((sum, e) => sum + Math.abs(e.amount), 0);
  const workspaceDebited = consumeEvents
    .filter((e) => e.wallet_type === "workspace")
    .reduce((sum, e) => sum + Math.abs(e.amount), 0);
  const organizationDebited = consumeEvents
    .filter((e) => e.wallet_type === "organization")
    .reduce((sum, e) => sum + Math.abs(e.amount), 0);

  const hasTechnicalRefund = technicalRefundEvents.length > 0;
  const technicalRefundAmount = technicalRefundEvents.reduce(
    (sum, e) => sum + Math.abs(e.amount),
    0,
  );

  const hasLiquidationRefund = liquidationRefundEvents.length > 0;
  const liquidationRefundAmount = liquidationRefundEvents.reduce(
    (sum, e) => sum + Math.abs(e.amount),
    0,
  );

  // Consultar liquidación existente
  const { data: liquidation, error: liquidationError } = await supabaseServer
    .from("lead_generation_liquidations")
    .select(
      "id, operation_id, user_id, credits_delivered, credits_refunded, provisional_debit, personal_refunded, workspace_refunded, organization_refunded",
    )
    .eq("operation_id", operationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (liquidationError) {
    throw liquidationError;
  }

  const hasLiquidation = !!liquidation;

  return {
    hasDebit,
    debitAmount,
    personalDebited,
    workspaceDebited,
    organizationDebited,
    personalRefunded: liquidation?.personal_refunded ?? 0,
    workspaceRefunded: liquidation?.workspace_refunded ?? 0,
    organizationRefunded: liquidation?.organization_refunded ?? 0,
    hasTechnicalRefund,
    technicalRefundAmount,
    hasLiquidationRefund,
    liquidationRefundAmount,
    hasLiquidation,
    liquidationId: liquidation?.id ?? null,
    creditsDelivered: liquidation?.credits_delivered ?? 0,
    creditsRefunded: liquidation?.credits_refunded ?? 0,
    provisionalDebit: liquidation?.provisional_debit ?? 0,
  };
}

export async function getWalletBalances(
  userId: string,
  workspaceId: string,
  organizationId: string | null,
): Promise<WalletBalances> {
  const supabaseServer = await createSupabaseServerClient();

  const { data: personal } = await supabaseServer
    .from("personal_credits")
    .select("balance")
    .eq("user_id", userId)
    .single();

  const { data: workspace } = await supabaseServer
    .from("workspace_credits")
    .select("balance")
    .eq("workspace_id", workspaceId)
    .single();

  let organization: { balance: number } | null = null;
  if (organizationId) {
    const { data: org } = await supabaseServer
      .from("organization_credits")
      .select("balance")
      .eq("organization_id", organizationId)
      .single();
    organization = org;
  }

  return {
    personal: personal?.balance ?? null,
    workspace: workspace?.balance ?? null,
    organization: organization?.balance ?? null,
  };
}

export async function createLeadGenerationRequest(
  organizationId: string | null,
  workspaceId: string,
  userId: string,
  creditsRequested: number,
  idempotencyKey: string,
): Promise<string> {
  const supabaseServer = await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabaseServer.rpc("create_lead_generation_request", {
    p_organization_id: organizationId ?? null,
    p_workspace_id: workspaceId,
    p_user_id: userId,
    p_credits_requested: creditsRequested,
    p_idempotency_key: idempotencyKey,
    p_campaign_id: null,
  });

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error("INVALID_CREATE_LEAD_GENERATION_REQUEST_RESULT");
  }

  return data as string;
}

export async function prepayCredits(
  workspaceId: string,
  userId: string,
  amount: number,
  idempotencyKey?: string,
  operationId?: string,
  niche?: string,
  location?: string,
): Promise<{
  operationId: string;
  isNew: boolean;
  amountDebited: boolean;
  status: string;
  leadGenerationRunId: string | null;
}> {
  // ------------------------------------------------------------------
  // B4: RUTA ALTERNATIVA — NO UTILIZAR EN EL FLUJO OFICIAL DE GENERACIÓN
  // ------------------------------------------------------------------
  // Esta función utiliza claim_lead_generation_operation, que debita
  // ÚNICAMENTE la cartera personal (consume_personal_credits). No respeta
  // la prioridad de consumo Personal → Workspace → Organización ni realiza
  // distribución multi-cartera.
  //
  // La única ruta autorizada para el flujo oficial de generación de leads
  // es prepayLeadGenerationMultiwallet, que llama a la RPC
  // prepay_lead_generation_multiwallet (migración 043) y distribuye el
  // débito entre las tres carteras de forma atómica.
  //
  // generateLeadsApplication NO importa ni llama a esta función.
  // Esta ruta se mantiene únicamente para consumidores legítimos existentes
  // (pruebas) y no debe sustituir accidentalmente al flujo multi-cartera.
  // ------------------------------------------------------------------
  const supabaseServer =
    await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabaseServer
    .from("workspace_members")
    .select("workspace_id, tenant_id")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }

  const tenantId = member.tenant_id;

  if (!idempotencyKey) {
    throw new Error("MISSING_IDEMPOTENCY_KEY");
  }

  // --------------------------------------------------------
  // B2: Claim atómico de la operación via función RPC
  // INSERT ... ON CONFLICT garantiza una sola operación lógica
  // por (tenant_id, workspace_id, idempotency_key) incluso
  // bajo concurrencia.
  // --------------------------------------------------------

  const {
    data: claimResult,
    error: claimError,
  } = await supabaseServer.rpc(
    "claim_lead_generation_operation",
    {
      p_tenant_id: tenantId,
      p_workspace_id: workspaceId,
      p_idempotency_key: idempotencyKey,
      p_user_id: userId,
      p_amount: amount,
      p_niche: niche ?? null,
      p_location: location ?? null,
      p_source_preference: 'lead_generation',
    }
  );

  if (claimError) {
    throw claimError;
  }

  if (!claimResult || !Array.isArray(claimResult) || claimResult.length !== 1) {
    throw new Error("INVALID_CLAIM_RESULT");
  }

  const claim = claimResult[0];
  const claimedOperationId = claim.operation_id as string;
  const isNew = claim.is_new;
  const amountDebited = claim.amount_debited;
  const status = claim.status;
  const leadGenerationRunId = claim.lead_generation_run_id as string | null;

  // --------------------------------------------------------
  // B3: La función RPC ya verificó integridad de parámetros
  //   (amount, user_id, tenant_id, niche, location) al reutilizar
//   una operación existente. Si llegamos aquí, los parámetros
//   son consistentes.
  // --------------------------------------------------------

  // --------------------------------------------------------
  // B4 y C: Gestionar el estado del débito
  //   claim_lead_generation_operation ya ejecutó el débito
  //   internamente (misma transacción). amount_debited indica
  //   si el débito se confirmó. Si la operación ya está
  //   vinculada a un run de generación, no se puede reutilizar.
  // --------------------------------------------------------

  if (leadGenerationRunId && status === 'completed') {
    // La operación ya fue usada para una generación. No se puede
    // reutilizar para otra ejecución.
    throw new Error("PREPAY_ALREADY_USED");
  }

  // No hay segundo débito: claim_lead_generation_operation ya
  // gestionó el consumo dentro de la misma transacción.
  // amount_debited refleja si el débito se confirmó.

  return {
    operationId: claimedOperationId,
    isNew,
    amountDebited,
    status,
    leadGenerationRunId,
  };
}

export async function prepayLeadGenerationMultiwallet(
  userId: string,
  workspaceId: string,
  organizationId: string | null,
  amount: number,
  idempotencyKey: string,
  operationId: string,
  sourcePreference: string,
  niche: string,
  location: string,
): Promise<{
  operationId: string;
  isNew: boolean;
  personalDebited: number;
  workspaceDebited: number;
  organizationDebited: number;
  totalDebited: number;
  remainingPersonal: number;
  remainingWorkspace: number;
  remainingOrganization: number | null;
  leadGenerationRunId: string | null;
  status: string;
}> {
  const supabaseServer =
    await createSupabaseServerClient();

  if (!idempotencyKey) {
    throw new Error("MISSING_IDEMPOTENCY_KEY");
  }

  const {
    data,
    error,
  } = await supabaseServer.rpc(
    "prepay_lead_generation_multiwallet",
    {
      p_user_id: userId,
      p_workspace_id: workspaceId,
      p_organization_id: organizationId ?? null,
      p_amount: amount,
      p_idempotency_key: idempotencyKey,
      p_operation_id: operationId,
      p_source_preference: sourcePreference,
      p_niche: niche,
      p_location: location,
    }
  );

  if (error) {
    throw error;
  }

  if (!data || !Array.isArray(data) || data.length !== 1) {
    throw new Error("INVALID_PREPAY_MULTIWALLET_RESULT");
  }

  const result = data[0];

  return {
    operationId: result.operation_id,
    isNew: result.is_new,
    personalDebited: result.personal_debited,
    workspaceDebited: result.workspace_debited,
    organizationDebited: result.organization_debited,
    totalDebited: result.total_debited,
    remainingPersonal: result.remaining_personal,
    remainingWorkspace: result.remaining_workspace,
    remainingOrganization: result.remaining_organization,
    leadGenerationRunId: result.lead_generation_run_id ?? null,
    status: result.status,
  };
}

export async function finalizeLeadGeneration(
  input: FinalizeLeadGenerationInput
): Promise<FinalizeLeadGenerationResult> {
  const supabaseServer =
    await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabaseServer
    .from("workspace_members")
    .select("workspace_id, tenant_id")
    .eq("user_id", input.userId)
    .eq("workspace_id", input.workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }

  const tenantId = member.tenant_id;

  const operationId = input.operationId ?? crypto.randomUUID();

  // Si no es prepago, reclamar registro de operación aquí.
  // Si es prepago, la operación ya fue reclamada por prepayCredits.
  if (!input.prepaid) {
    const { error: opError } = await supabaseServer
      .from("operation_records")
      .insert({
        id: operationId,
        idempotency_key: input.idempotencyKey ?? null,
        tenant_id: tenantId,
        workspace_id: input.workspaceId,
        user_id: input.userId,
        operation_type: "lead_generation",
        resource_type: "lead_credit",
        quantity: input.quantityRequested,
        status: "claimed",
        result_payload: {},
      });

    if (opError) {
      throw opError;
    }
  }

  // Validar membresía en el workspace antes de finalizar generación
  const {
    data: memberCheck,
    error: memberCheckError,
  } = await supabaseServer
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.userId)
    .eq("workspace_id", input.workspaceId)
    .single();

  if (memberCheckError || !memberCheck) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const {
    data,
    error,
  } = await supabaseServer.rpc(
    "finalize_lead_generation",
    {
      p_workspace_id: input.workspaceId,
      p_user_id: input.userId,
      p_tenant_id: input.tenantId,
      p_niche: input.niche,
      p_location: input.location,
      p_quantity_requested: input.quantityRequested,
      p_leads: input.leads.map((lead) => ({
        niche: lead.niche,
        company_name: lead.companyName,
        location: lead.location,
        website: lead.website ?? null,
        email: lead.email ?? null,
        phone: lead.phone ?? null,
        name: lead.name ?? null,
        qualification: toPersistenceQualification(lead.qualification),
      })),
      p_idempotency_key: input.idempotencyKey ?? null,
      p_operation_id: operationId,
      p_prepaid: input.prepaid ?? false,
    }
  );

  if (error) {
    throw error;
  }

  if (!data || !Array.isArray(data) || data.length !== 1) {
    throw new Error("INVALID_FINALIZE_LEAD_GENERATION_RESULT");
  }

  const result = data[0];

  return {
    runId: result.run_id,
    quantityRequested: result.quantity_requested,
    quantityGenerated: result.quantity_generated,
    creditsUsed: result.credits_used,
    remainingCredits: result.remaining_credits,
    status: result.status,
  };
}

export async function liquidateLeadGeneration(
  input: LiquidateLeadGenerationInput
): Promise<LiquidateLeadGenerationResult> {
  const supabaseServer =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabaseServer.rpc("liquidate_lead_generation", {
    p_operation_id: input.operationId,
    p_user_id: input.userId,
    p_leads_delivered: input.leadsDelivered,
  });

  if (error) {
    throw error;
  }

  if (!data || !Array.isArray(data) || data.length !== 1) {
    throw new Error("INVALID_LIQUIDATE_LEAD_GENERATION_RESULT");
  }

  const result = data[0];

  return {
    liquidationId: result.liquidation_id,
    operationId: result.operation_id,
    provisionalDebit: result.provisional_debit,
    creditsDelivered: result.credits_delivered,
    creditsFinal: result.credits_final,
    refundAmount: result.refund_amount,
    personalRefunded: result.personal_refunded,
    workspaceRefunded: result.workspace_refunded,
    organizationRefunded: result.organization_refunded,
    status: result.status,
  };
}

export async function confirmTechnicalFailureAndRefund(
  input: ConfirmTechnicalFailureAndRefundInput
): Promise<ConfirmTechnicalFailureAndRefundResult> {
  const supabaseAdmin =
    await createSupabaseAdmin();

  const {
    data,
    error,
  } = await supabaseAdmin.rpc(
    "confirm_technical_failure_and_refund",
    {
      p_operation_id: input.operationId,
      p_user_id: input.userId,
      p_reason: input.reason ?? "technical_failure",
    },
  );

  if (error) {
    throw error;
  }

  if (!data || !Array.isArray(data) || data.length !== 1) {
    throw new Error("INVALID_CONFIRM_TECHNICAL_FAILURE_AND_REFUND_RESULT");
  }

  const result = data[0];

  return {
    refundId: result.refund_id,
    operationId: result.operation_id,
    totalRefunded: result.total_refunded,
    personalRefunded: result.personal_refunded,
    workspaceRefunded: result.workspace_refunded,
    organizationRefunded: result.organization_refunded,
    status: result.status,
  };
}

export async function refundLeadGenerationCredits(
  input: RefundLeadGenerationCreditsInput
): Promise<RefundLeadGenerationCreditsResult> {
  const supabaseServer =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabaseServer.rpc("refund_lead_generation_credits", {
    p_operation_id: input.operationId,
    p_user_id: input.userId,
    p_reason: input.reason ?? "technical_failure",
  });

  if (error) {
    throw error;
  }

  if (!data || !Array.isArray(data) || data.length !== 1) {
    throw new Error("INVALID_REFUND_LEAD_GENERATION_RESULT");
  }

  const result = data[0];

  return {
    refundId: result.refund_id,
    operationId: result.operation_id,
    totalRefunded: result.total_refunded,
    personalRefunded: result.personal_refunded,
    workspaceRefunded: result.workspace_refunded,
    organizationRefunded: result.organization_refunded,
    status: result.status,
  };
}

export async function recoverLeadGeneration(
  input: RecoverLeadGenerationInput
): Promise<RecoverLeadGenerationResult> {
  const supabaseServer =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabaseServer.rpc("recover_lead_generation", {
    p_operation_id: input.operationId,
    p_user_id: input.userId,
  });

  if (error) {
    throw error;
  }

  if (!data || !Array.isArray(data) || data.length !== 1) {
    throw new Error("INVALID_RECOVER_LEAD_GENERATION_RESULT");
  }

  const result = data[0];

  return {
    operationId: result.operation_id,
    operationStatus: result.operation_status,
    debitExists: result.debit_exists,
    debitAmount: result.debit_amount,
    resultsExist: result.results_exist,
    resultsCount: result.results_count,
    actionTaken: result.action_taken,
    status: result.status,
  };
}
