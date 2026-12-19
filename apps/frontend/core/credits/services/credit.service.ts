import {
  consumePersonalCredits,
  consumeWorkspaceCredits,
  getWorkspaceCredits,
  grantDailyPersonalCredits,
  grantInitialPersonalCredits,
  grantPromotionMonthlyCredits,
  grantWorkspaceCredits,
  hasReceivedInitialCredits,
  incorporateContactAndConsumeCredit,
  assignFirst99Promotion,
} from "@/core/credits/repositories/credits.repository";
import {
  createSupabaseServerClient,
  type ServerSupabaseClient,
} from "@/lib/supabase/server";

import {
  validarCualificacionCobrable,
} from "./qualification-validator";

// --- Recuperación de concesiones fallidas (user_credit_grant_pending) ---
const PENDING_GRANT_STATUS_COMPLETED = "completed";
const PENDING_GRANT_STATUS_FAILED = "failed";
const PENDING_GRANT_STATUS_PENDING = "pending";

async function registrarCreditoPendiente(
  supabase: ServerSupabaseClient,
  userId: string,
  workspaceId: string | null,
  amount: number,
  eventType: string,
  idempotencyKey: string,
) {
  await supabase
    .from("user_credit_grant_pending")
    .upsert(
      {
        user_id: userId,
        workspace_id: workspaceId,
        amount,
        event_type: eventType,
        idempotency_key: idempotencyKey,
        status: PENDING_GRANT_STATUS_PENDING,
      },
      { onConflict: "user_id,idempotency_key" },
    );
}

async function marcarCreditoCompletado(
  supabase: ServerSupabaseClient,
  userId: string,
  idempotencyKey: string,
) {
  await supabase
    .from("user_credit_grant_pending")
    .update({
      status: PENDING_GRANT_STATUS_COMPLETED,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("idempotency_key", idempotencyKey);
}

async function marcarCreditoFallido(
  supabase: ServerSupabaseClient,
  userId: string,
  idempotencyKey: string,
  reason: string,
) {
  await supabase
    .from("user_credit_grant_pending")
    .update({
      status: PENDING_GRANT_STATUS_FAILED,
      failure_reason: reason,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("idempotency_key", idempotencyKey);
}

export async function retryPendingGrants(userId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();

  // Validar que el usuario existe y está autenticado
  const { data: authUser, error: userError } = await supabase.auth.getUser();
  if (userError || !authUser || !authUser.user) {
    throw new Error("UNAUTHENTICATED");
  }

  if (authUser.user.id !== userId) {
    throw new Error("UNAUTHORIZED: cannot retry grants for another user");
  }

  // Usar cliente autenticado; la RPC vuelve a validar la identidad
  const {
    data: result,
    error,
  } = await supabase.rpc("retry_pending_grants", { p_user_id: userId });

  if (error) {
    // No lanzar: la recuperación es best-effort y el siguiente intento
    // (nuevo onboarding o llamada explícita) volverá a revisar los registros.
    return;
  }

  // result es un jsonb con contadores; no se requiere acción adicional.
  void result;
}

export class CreditService {

  static validarCualificacionCobrable(
    qualification: string | null | undefined,
  ): boolean {
    return validarCualificacionCobrable(qualification);
  }

  static async validarSaldoSuficiente(
    workspaceId: string,
    userId: string,
    amount: number,
  ): Promise<{ suficiente: boolean; balance: number }> {
    const {
      data,
      error,
    } = await getWorkspaceCredits(workspaceId, userId);

    if (error || !data) {
      return { suficiente: false, balance: 0 };
    }

    const balance = Number(data.balance ?? 0);
    return {
      suficiente: balance >= amount,
      balance,
    };
  }

  static async validarSaldoSuficientePorFuente(
    workspaceId: string,
    userId: string,
    amount: number,
  ): Promise<{
    suficiente: boolean;
    initialDailyBalance: number;
    promotionalBalance: number;
    totalBalance: number;
  }> {
    const supabase = await createSupabaseServerClient();

    const {
      data: sources,
      error: sourcesError,
    } = await supabase
      .from("workspace_credit_sources")
      .select("source_type, available_balance")
      .eq("workspace_id", workspaceId);

    if (sourcesError || !sources) {
      return {
        suficiente: false,
        initialDailyBalance: 0,
        promotionalBalance: 0,
        totalBalance: 0,
      };
    }

    let initialDailyBalance = 0;
    let promotionalBalance = 0;

    for (const source of sources) {
      const balance = Number(source.available_balance ?? 0);
      if (source.source_type === 'initial_daily') {
        initialDailyBalance = balance;
      } else if (source.source_type === 'promotional') {
        promotionalBalance = balance;
      }
    }

    const totalBalance = initialDailyBalance + promotionalBalance;

    return {
      suficiente: totalBalance >= amount,
      initialDailyBalance,
      promotionalBalance,
      totalBalance,
    };
  }

  static async detectarDiscrepanciaBalanceEventos(
    workspaceId: string,
  ): Promise<{
    balance: number;
    sumaEventos: number;
    discrepancia: number;
    hayDiscrepancia: boolean;
  }> {
    const supabase = await createSupabaseServerClient();

    const {
      data: credits,
      error: creditsError,
    } = await supabase
      .from("workspace_credits")
      .select("balance")
      .eq("workspace_id", workspaceId)
      .single();

    if (creditsError || !credits) {
      return {
        balance: 0,
        sumaEventos: 0,
        discrepancia: 0,
        hayDiscrepancia: false,
      };
    }

    const balance = Number(credits.balance ?? 0);

    const {
      data: events,
      error: eventsError,
    } = await supabase
      .from("credit_events")
      .select("amount, type")
      .eq("workspace_id", workspaceId);

    if (eventsError) {
      return {
        balance,
        sumaEventos: 0,
        discrepancia: balance,
        hayDiscrepancia: true,
      };
    }

    let sumaEventos = 0;
    for (const event of events ?? []) {
      const amount = Number(event.amount ?? 0);
      if (event.type === "consume") {
        sumaEventos -= amount;
      } else {
        sumaEventos += amount;
      }
    }

    const discrepancia = balance - sumaEventos;
    return {
      balance,
      sumaEventos,
      discrepancia,
      hayDiscrepancia: discrepancia !== 0,
    };
  }

  static async getCredits(
    workspaceId: string,
    userId: string
  ) {
    return getWorkspaceCredits(
      workspaceId,
      userId
    );
  }

  static async grantDailyCredits(
    userId: string,
  ) {
    return grantDailyPersonalCredits(
      userId,
    );
  }

  static async consumeCredits(
    workspaceId: string,
    userId: string,
    amount: number,
    idempotencyKey?: string,
    operationId?: string,
    sourcePreference?: string,
  ) {
    // La validacion definitiva de saldo se realiza dentro de la transaccion SQL
    // en consume_workspace_credits. TypeScript no valida saldo como garantia
    // de consumo; solo realiza validaciones de formato y permisos.
    return consumeWorkspaceCredits(
      workspaceId,
      userId,
      amount,
      idempotencyKey,
      operationId,
      sourcePreference ?? 'initial_daily,promotional,purchased',
    );
  }

  static async consumePersonalCredits(
    userId: string,
    amount: number,
    idempotencyKey?: string,
    operationId?: string,
    sourcePreference?: string,
  ) {
    return consumePersonalCredits(
      userId,
      amount,
      idempotencyKey,
      operationId,
      sourcePreference ?? 'lead_generation',
    );
  }


  static async incorporateContactAndConsumeCredit(
    workspaceId: string,
    userId: string,
    email: string | null,
    phone: string | null,
    name: string | null,
    companyName: string | null,
    idempotencyKey: string | null,
  ) {
    return incorporateContactAndConsumeCredit(
      workspaceId,
      userId,
      email,
      phone,
      name,
      companyName,
      idempotencyKey,
    );
  }

  static async grantWorkspaceCredits(
    workspaceId: string,
    userId: string,
    amount: number,
    eventType: "grant" | "initial_grant" | "daily_grant" | "promotion_grant" | "purchase_grant" | "purchase" | "admin_grant",
    idempotencyKey?: string,
  ) {
    // Mapeo de tipo de evento a bolsa de creditos:
    // - purchase_grant y purchase -> purchased (solo con pago confirmado, verificado por el llamante)
    // - promotion_grant -> promotional
    // - initial_grant y daily_grant -> initial_daily
    // - admin_grant y grant -> initial_daily (clasificacion por defecto, SQL requiere source_type no nulo)
    const sourceType: 'initial_daily' | 'promotional' | 'purchased' =
      eventType === 'promotion_grant' ? 'promotional' :
      (eventType === 'purchase_grant' || eventType === 'purchase') ? 'purchased' :
      'initial_daily';

    return grantWorkspaceCredits(
      workspaceId,
      userId,
      amount,
      eventType,
      idempotencyKey,
      sourceType,
    );
  }

  static async assignFirst99Promotion(
    userId: string,
    workspaceId: string,
    assignedAt?: string | null,
  ) {
    return assignFirst99Promotion(
      userId,
      workspaceId,
      assignedAt,
    );
  }

  static async grantPromotionMonthlyCredits(
    userId: string,
    workspaceId: string,
  ) {
    return grantPromotionMonthlyCredits(
      userId,
      workspaceId,
    );
  }

  static async hasReceivedInitialCredits(
    userId: string,
  ) {
    return hasReceivedInitialCredits(userId);
  }

  static async grantInitialCredits(
    userId: string,
    idempotencyKey: string,
  ) {
    const supabase = await createSupabaseServerClient();
    const {
      data: existing,
      error: existingError,
    } = await supabase
      .from("user_credit_grant_pending")
      .select("status")
      .eq("user_id", userId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (existingError) {
      throw existingError;
    }
    if (existing?.status === PENDING_GRANT_STATUS_COMPLETED) {
      return;
    }
    await registrarCreditoPendiente(
      supabase,
      userId,
      null,
      70,
      "initial_grant",
      idempotencyKey,
    );
    try {
      const balance = await grantInitialPersonalCredits(userId, idempotencyKey);
      await marcarCreditoCompletado(supabase, userId, idempotencyKey);
      return balance;
    } catch (error) {
      await marcarCreditoFallido(
        supabase,
        userId,
        idempotencyKey,
        String(error),
      );
      throw error;
    }
  }

  static async grantWorkspaceInitialCredits(
    workspaceId: string,
    userId: string,
    idempotencyKey: string,
  ) {
    const supabase = await createSupabaseServerClient();

    const {
      data: member,
      error: memberError,
    } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", userId)
      .eq("workspace_id", workspaceId)
      .single();

    if (memberError || !member) {
      throw new Error("WORKSPACE_ACCESS_DENIED");
    }

    const {
      data: existing,
      error: existingError,
    } = await supabase
      .from("user_credit_grant_pending")
      .select("status")
      .eq("user_id", userId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (existingError) {
      throw existingError;
    }
    if (existing?.status === PENDING_GRANT_STATUS_COMPLETED) {
      return;
    }
    await registrarCreditoPendiente(
      supabase,
      userId,
      workspaceId,
      70,
      "initial_grant",
      idempotencyKey,
    );
    try {
      const balance = await grantWorkspaceCredits(
        workspaceId,
        userId,
        70,
        "initial_grant",
        idempotencyKey,
        "initial_daily",
      );
      await marcarCreditoCompletado(supabase, userId, idempotencyKey);
      return balance;
    } catch (error) {
      await marcarCreditoFallido(
        supabase,
        userId,
        idempotencyKey,
        String(error),
      );
      throw error;
    }
  }

}
