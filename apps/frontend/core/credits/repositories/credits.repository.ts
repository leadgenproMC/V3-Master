import {
  createSupabaseAdmin,
} from "@/lib/supabase/admin";

import {
  createSupabaseServerClient,
  type ServerSupabaseClient,
} from "@/lib/supabase/server";

import {
  validarCualificacionCobrable,
} from "../services/qualification-validator";

export async function getWorkspaceCredits(
  workspaceId: string,
  userId: string,
  supabaseClient?: ServerSupabaseClient,
) {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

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
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }

  const {
    data,
    error,
  } = await supabase
    .from("workspace_credits")
    .select("*")
    .eq(
      "workspace_id",
      workspaceId,
    )
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data; // Puede ser null si no existe fila para este workspace
}

export async function getPersonalCredits(
  userId: string,
  supabaseClient?: ServerSupabaseClient,
) {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

  const {
    data,
    error,
  } = await supabase
    .from("personal_credits")
    .select("*")
    .eq(
      "user_id",
      userId,
    )
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data; // Puede ser null si no existe fila para este usuario
}

export async function consumeWorkspaceCredits(
  workspaceId: string,
  userId: string,
  amount: number,
  idempotencyKey?: string,
  operationId?: string,
  sourcePreference?: string,
  supabaseClient?: ServerSupabaseClient,
): Promise<number> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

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
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }

  const {
    data,
    error,
  } = await supabase.rpc(
    "consume_workspace_credits",
    {
      p_workspace_id: workspaceId,
      p_user_id: userId,
      p_amount: amount,
      p_idempotency_key: idempotencyKey ?? null,
      p_operation_id: operationId ?? null,
      p_source_preference: sourcePreference ?? 'initial_daily,promotional,purchased',
    }
  );

  if (error) {
    throw error;
  }

  return data as number;
}

export async function grantDailyPersonalCredits(
  userId: string,
  supabaseClient?: ServerSupabaseClient,
): Promise<number> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

  const {
    data,
    error,
  } = await supabase.rpc(
    "grant_daily_credits",
    {
      p_user_id: userId,
    }
  );

  if (error) {
    throw error;
  }

  return data as number;
}

export async function consumePersonalCredits(
  userId: string,
  amount: number,
  idempotencyKey?: string,
  operationId?: string,
  sourcePreference?: string,
  supabaseClient?: ServerSupabaseClient,
): Promise<number> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

  const {
    data,
    error,
  } = await supabase.rpc(
    "consume_credits_for_leads",
    {
      p_wallet_type: "personal",
      p_wallet_id: userId,
      p_user_id: userId,
      p_amount: amount,
      p_idempotency_key: idempotencyKey ?? null,
      p_source: sourcePreference ?? "lead_generation",
    }
  );

  if (error) {
    throw error;
  }

  return data as number;
}

export async function incorporateContactAndConsumeCredit(
  workspaceId: string,
  userId: string,
  email: string | null,
  phone: string | null,
  name: string | null,
  companyName: string | null,
  idempotencyKey: string | null,
  supabaseClient?: ServerSupabaseClient,
): Promise<{
  contactId: string;
  contactCreated: boolean;
  creditConsumed: boolean;
  humanReviewRequired: boolean;
  message: string;
}> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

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
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }

  const {
    data,
    error,
  } = await supabase.rpc(
    "incorporate_contact_and_consume_credit",
    {
      p_workspace_id: workspaceId,
      p_user_id: userId,
      p_email: email ?? null,
      p_phone: phone ?? null,
      p_name: name ?? null,
      p_company_name: companyName ?? null,
      p_idempotency_key: idempotencyKey ?? null,
    }
  );

  if (error) {
    throw error;
  }

  return data[0] as {
    contactId: string;
    contactCreated: boolean;
    creditConsumed: boolean;
    humanReviewRequired: boolean;
    message: string;
  };
}

export async function grantWorkspaceCredits(
  workspaceId: string,
  userId: string,
  amount: number,
  eventType: "grant" | "initial_grant" | "daily_grant" | "promotion_grant" | "purchase_grant" | "purchase" | "admin_grant",
  idempotencyKey?: string,
  sourceType?: 'initial_daily' | 'promotional' | 'purchased' | null,
  supabaseClient?: ServerSupabaseClient,
): Promise<number> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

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
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }

  const {
    data,
    error,
  } = await supabase.rpc(
    "grant_workspace_credits",
    {
      p_workspace_id: workspaceId,
      p_user_id: userId,
      p_amount: amount,
      p_event_type: eventType,
      p_idempotency_key: idempotencyKey ?? null,
      p_source_type: sourceType ?? null,
    }
  );

  if (error) {
    throw error;
  }

  return data as number;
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
  const supabase = await createSupabaseAdmin();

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
    data,
    error,
  } = await supabase.rpc(
    "grant_workspace_credits",
    {
      p_workspace_id: workspaceId,
      p_user_id: userId,
      p_amount: amount,
      p_event_type: eventType,
      p_idempotency_key: idempotencyKey ?? null,
      p_source_type: sourceType ?? null,
    }
  );

  if (error) {
    throw error;
  }

  return data as number;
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
  const supabase = await createSupabaseAdmin();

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
    data,
    error,
  } = await supabase
    .from("workspace_credits")
    .select("*")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data; // Puede ser null si no existe fila para este workspace
}

export async function assignFirst99Promotion(
  userId: string,
  workspaceId: string,
  assignedAt?: string | null,
  supabaseClient?: ServerSupabaseClient,
): Promise<{
  id: string;
  user_id: string;
  workspace_id: string;
  promotion_code: string;
  promotion_rank: number;
  monthly_credits: number;
  duration_months: number;
  started_at: string;
  assigned_at: string | null;
  expires_at: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

  const {
    data,
    error,
  } = await supabase.rpc(
    "assign_first_99_promotion",
    {
      p_user_id: userId,
      p_workspace_id: workspaceId,
      p_assigned_at: assignedAt ?? null,
    }
  );

  if (error) {
    throw error;
  }

  return data as {
    id: string;
    user_id: string;
    workspace_id: string;
    promotion_code: string;
    promotion_rank: number;
    monthly_credits: number;
    duration_months: number;
    started_at: string;
    assigned_at: string | null;
    expires_at: string | null;
    active: boolean;
    created_at: string;
    updated_at: string;
  };
}

export async function grantPromotionMonthlyCredits(
  userId: string,
  workspaceId: string,
  supabaseClient?: ServerSupabaseClient,
): Promise<number> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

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
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }

  const {
    data,
    error,
  } = await supabase.rpc(
    "grant_promotion_monthly_credits",
    {
      p_user_id: userId,
      p_workspace_id: workspaceId,
    }
  );

  if (error) {
    throw error;
  }

  return data as number;
}

export async function hasReceivedInitialCredits(
  userId: string,
  supabaseClient?: ServerSupabaseClient,
): Promise<boolean> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

  const {
    data,
    error,
  } = await supabase
    .from("user_initial_credit_grant")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return Boolean(data);
}

export async function grantInitialPersonalCredits(
  userId: string,
  idempotencyKey: string,
  supabaseClient?: ServerSupabaseClient,
): Promise<number> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

  /*
   * Concesión inicial atómica en una sola transacción PostgreSQL.
   * La RPC grant_initial_credits_atomic garantiza:
   *   - Validación de identidad (auth.uid = p_user_id)
   *   - Idempotencia por idempotency_key
   *   - Concesión efectiva de 70 créditos personales
   *   - Registro trazable en credit_events y user_initial_credit_grant
   *
   * No hay concesión sin trazabilidad, ni trazabilidad sin concesión.
   */

  const {
    data: newBalance,
    error,
  } = await supabase.rpc(
    "grant_initial_credits_atomic",
    {
      p_user_id: userId,
      p_idempotency_key: idempotencyKey,
    }
  );

  if (error) {
    throw error;
  }

  return newBalance as number;
}

export async function grantWorkspaceInitialCredits(
  workspaceId: string,
  userId: string,
  idempotencyKey: string,
  supabaseClient?: ServerSupabaseClient,
): Promise<number> {
  return grantWorkspaceCredits(
    workspaceId,
    userId,
    70,
    'initial_grant',
    idempotencyKey,
    'initial_daily',
    supabaseClient,
  );
}

/**
 * Concesi?n diaria de 3 cr?ditos al workspace.
 * La RPC valida la identidad/membres?a y gestiona fecha local,
 * idempotencia y concurrencia en la base de datos.
 */
export async function grantDailyWorkspaceCredits(
  workspaceId: string,
  userId: string,
): Promise<number> {
  const supabase = await createSupabaseAdmin();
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
  const { data, error } = await supabase.rpc(
    "grant_daily_credits",
    {
      p_workspace_id: workspaceId,
      p_user_id: userId,
    },
  );
  if (error) {
    throw error;
  }
  return data as number;
}

/**
 * Concesión inicial de 70 créditos al workspace.
 * Llama a la RPC grant_workspace_credits(p_workspace_id, p_user_id, p_amount, p_event_type, p_idempotency_key, p_source_type).
 * Valida membresía y aplica idempotencia por idempotency_key.
 */
export async function grantInitialCredits(
  workspaceId: string,
  userId: string,
  idempotencyKey: string,
  supabaseClient?: ServerSupabaseClient,
): Promise<number> {
  const supabase = supabaseClient ?? (await createSupabaseServerClient());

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
    data,
    error,
  } = await supabase.rpc(
    "grant_workspace_credits",
    {
      p_workspace_id: workspaceId,
      p_user_id: userId,
      p_amount: 70,
      p_event_type: "initial_grant",
      p_idempotency_key: idempotencyKey,
      p_source_type: "initial_daily",
    }
  );

  if (error) {
    throw error;
  }

  return data as number;
}
