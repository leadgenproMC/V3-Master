import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  consumeWorkspaceCredits as consumeWorkspaceCreditsFromA,
  getWorkspaceCredits as getWorkspaceCreditsFromA,
  getWorkspaceCreditsAdmin as getWorkspaceCreditsAdminFromA,
  grantWorkspaceCredits as grantWorkspaceCreditsFromA,
  grantWorkspaceCreditsAdmin as grantWorkspaceCreditsAdminFromA,
  grantDailyWorkspaceCredits as grantDailyWorkspaceCreditsFromA,
  grantInitialCredits as grantInitialCreditsFromA,
} from "@/core/credits/repositories/credits.repository";

export async function getWorkspaceCredits(
  workspaceId: string,
  userId: string,
) {
  return getWorkspaceCreditsFromA(workspaceId, userId);
}

export async function consumeWorkspaceCredits(
  workspaceId: string,
  userId: string,
  amount: number,
  idempotencyKey?: string,
  operationId?: string,
  sourcePreference = 'initial_daily,promotional,purchased',
): Promise<number> {
  return consumeWorkspaceCreditsFromA(
    workspaceId,
    userId,
    amount,
    idempotencyKey,
    operationId,
    sourcePreference,
  );
}

/**
 * Concesión de créditos por compra (one-time).
 *
 * La función SQL grant_workspace_credits realiza:
 *  - bloqueo del registro
 *  - concesión de créditos
 *  - creación del evento de concesión
 *  - actualización del balance
 *  - idempotencia por idempotency_key
 */
export async function grantWorkspaceCredits(
  workspaceId: string,
  userId: string,
  amount: number,
  eventType: "grant" | "initial_grant" | "daily_grant" | "promotion_grant" | "purchase_grant" | "purchase" | "admin_grant" = "purchase_grant",
  idempotencyKey?: string,
  sourceType?: 'initial_daily' | 'promotional' | 'purchased' | null,
): Promise<number> {
  const resolvedSourceType: 'initial_daily' | 'promotional' | 'purchased' =
    sourceType ?? (eventType === 'promotion_grant' ? 'promotional' :
    (eventType === 'purchase_grant' || eventType === 'purchase') ? 'purchased' :
    'initial_daily');

  return grantWorkspaceCreditsFromA(workspaceId, userId, amount, eventType, idempotencyKey, resolvedSourceType);
}

/**
 * Concesión de créditos para operaciones internas de webhook y recovery.
 * Utiliza exclusivamente createSupabaseAdmin() (service_role) para no
 * depender del contexto de sesión del usuario ni de cookies.
 */
export async function grantWorkspaceCreditsAdmin(
  workspaceId: string,
  userId: string,
  amount: number,
  eventType: "grant" | "initial_grant" | "daily_grant" | "promotion_grant" | "purchase_grant" | "purchase" | "admin_grant" = "purchase_grant",
  idempotencyKey?: string,
  sourceType?: 'initial_daily' | 'promotional' | 'purchased' | null,
): Promise<number> {
  return grantWorkspaceCreditsAdminFromA(
    workspaceId,
    userId,
    amount,
    eventType,
    idempotencyKey,
    sourceType,
  );
}

/**
 * Obtener créditos del workspace para operaciones internas de webhook y recovery.
 * Utiliza exclusivamente createSupabaseAdmin() (service_role) para no
 * depender del contexto de sesión del usuario ni de cookies.
 */
export async function getWorkspaceCreditsAdmin(
  workspaceId: string,
  userId: string,
): Promise<{ workspace_id: string; balance?: number } | null> {
  return getWorkspaceCreditsAdminFromA(workspaceId, userId);
}

/**
 * Concesión diaria atómica mediante RPC.
 *
 * La función SQL realiza:
 *  - validación de membresía
 *  - idempotencia por usuario y fecha local (zona horaria del usuario)
 *  - concesión de 3 créditos
 *  - creación del evento daily_grant
 *  - actualización del balance
 */
export async function grantDailyWorkspaceCredits(
  workspaceId: string,
  userId: string
): Promise<number> {

  return grantDailyWorkspaceCreditsFromA(workspaceId, userId);
}

/**
 * Obtener el workspace personal B2C de un usuario.
 *
 * Relación real (indirecta, vía auth.users):
 * personal_accounts.user_id → auth.users.id
 * workspaces.owner_id → auth.users.id
 *
 * No existe columna personal_account_id en workspaces.
 * No hay FK directa entre personal_accounts y workspaces.
 * Se resuelven con consultas separadas y explícitas.
 *
 * Si el usuario no tiene workspace personal, devuelve null.
 * Nunca selecciona arbitrariamente un workspace compartido.
 */
export async function getPersonalWorkspaceForUser(
  userId: string
): Promise<{ workspace_id: string } | null> {

  const supabase = await createSupabaseServerClient();

  /*
   * Paso 1: Verificar que el usuario tiene una cuenta personal.
   */
  const {
    data: personalAccount,
    error: personalAccountError,
  } = await supabase
    .from("personal_accounts")
    .select("id, user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (personalAccountError) {
    throw personalAccountError;
  }

  if (!personalAccount) {
    return null;
  }

  /*
   * Paso 2: Buscar workspace personal B2C por owner_id del usuario.
   * No se asume relación vía personal_account_id (no existe en el esquema).
   */
  const {
    data: existingWorkspace,
    error: existingWorkspaceError,
  } = await supabase
    .from("workspaces")
    .select("id, tenant_type")
    .eq("owner_id", userId)
    .eq("tenant_type", "b2c")
    .maybeSingle();

  if (existingWorkspaceError) {
    throw existingWorkspaceError;
  }

  if (!existingWorkspace) {
    return null;
  }

  return {
    workspace_id: existingWorkspace.id,
  };
}

/**
 * Concesión inicial de 70 créditos con trazabilidad de pendientes.
 *
 * Delegación a Repository A (core/credits/repositories/credits.repository)
 * que ejecuta la RPC grant_initial_credits_atomic en una sola transacción
 * PostgreSQL. Garantiza idempotencia por usuario y operación de negocio.
 */
export async function grantInitialCredits(
  workspaceId: string,
  userId: string,
  idempotencyKey: string,
): Promise<number> {
  return grantInitialCreditsFromA(workspaceId, userId, idempotencyKey);
}

/**
 * Registrar una concesión pendiente o fallida.
 *
 * No ejecuta recuperación automática. Solo registra para revisión
 * administrativa explícita.
 */
export async function recordPendingGrant(input: {
  userId: string;
  workspaceId?: string | null;
  amount: number;
  eventType: string;
  idempotencyKey: string;
  status?: 'pending' | 'completed' | 'failed';
  failureReason?: string | null;
  promotionCode?: string | null;
  grantPeriod?: string | null;
}): Promise<void> {

  const supabase = await createSupabaseServerClient();

  const {
    error,
  } = await supabase
    .from("user_credit_grant_pending")
    .insert({
      user_id: input.userId,
      workspace_id: input.workspaceId ?? null,
      amount: input.amount,
      event_type: input.eventType,
      idempotency_key: input.idempotencyKey,
      status: input.status ?? 'pending',
      failure_reason: input.failureReason ?? null,
      promotion_code: input.promotionCode ?? null,
      grant_period: input.grantPeriod ?? null,
    });

  if (error) {
    throw error;
  }
}
