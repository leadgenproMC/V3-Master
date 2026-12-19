import {
  createSupabaseServerClient,
  type ServerSupabaseClient,
} from "@/lib/supabase/server";

import { createSupabaseAdmin } from "@/lib/supabase/admin";

async function getSupabaseForUser(
  userId: string,
): Promise<ServerSupabaseClient> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  return supabase;
}

async function validateWorkspaceMembership(
  supabase: ServerSupabaseClient,
  workspaceId: string,
  userId: string,
): Promise<void> {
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
}

export async function getWorkspaceBilling(
  workspaceId: string,
  userId: string,
) {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  await validateWorkspaceMembership(supabase, workspaceId, userId);

  const {
    data,
    error,
  } = await supabase
    .from("workspace_billing")
    .select("id, workspace_id, plan, status, subscription_status, created_at, updated_at")
    .eq(
      "workspace_id",
      workspaceId
    )
    .single();

  if (error) {
    throw error;
  }


  return data;
}

export async function updateStripeCustomerId(
  workspaceId: string,
  stripeCustomerId: string,
  userId: string,
) {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  await validateWorkspaceMembership(supabase, workspaceId, userId);

  /*
   * Escritura de columna Stripe solo desde proceso de servidor confiable.
   */
  const admin = createSupabaseAdmin();

  const {
    error,
  } = await admin
    .from("workspace_billing")
    .update({
      stripe_customer_id:
        stripeCustomerId,
    })
    .eq(
      "workspace_id",
      workspaceId
    );

  if (error) {
    throw error;
  }

}
export async function updateWorkspaceSubscription(
  workspaceId: string,
  stripeSubscriptionId: string,
  subscriptionStatus: string,
  userId: string,
) {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  await validateWorkspaceMembership(supabase, workspaceId, userId);

  /*
   * Escritura de columnas Stripe solo desde proceso de servidor confiable.
   */
  const admin = createSupabaseAdmin();

  const { error } = await admin
    .from("workspace_billing")
    .update({
      stripe_subscription_id:
        stripeSubscriptionId,
      subscription_status:
        subscriptionStatus,
      updated_at:
        new Date()
          .toISOString(),
    })
    .eq(
      "workspace_id",
      workspaceId
    );

  if (error) {
    throw error;
  }

}

export type StripeWebhookClaimResult = {
  claimed: boolean;
  status: string;
  retry: boolean;
  attempt_count: number;
};
function isStripeWebhookClaimResult(
  value: unknown
): value is StripeWebhookClaimResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "claimed" in value &&
    typeof value.claimed === "boolean" &&
    "status" in value &&
    typeof value.status === "string" &&
    "attempt_count" in value &&
    typeof value.attempt_count === "number"
  );
}


export async function claimStripeWebhookEvent(
  eventId: string,
  eventType: string,
  workspaceId: string,
  eventPayload: Record<string, unknown>,
  webhookSignature: string | null,
  payloadHash: string | null,
  signatureVerified: boolean
): Promise<StripeWebhookClaimResult> {
  // Los webhooks de Stripe son procesos servidor-servidor.
  // No hay sesión de navegador ni token de autenticación de usuario.
  // Se utiliza el cliente de administrador de Supabase para invocar la RPC.
  const admin = createSupabaseAdmin();

  const {
    data,
    error,
  } = await admin.rpc(
    "claim_stripe_webhook_event",
    {
      p_event_id: eventId,
      p_event_type: eventType,
      p_workspace_id: workspaceId,
      p_event_payload: eventPayload,
      p_webhook_signature: webhookSignature,
      p_payload_hash: payloadHash,
      p_signature_verified: signatureVerified,
    }
  );

  if (error) {
    throw error;
  }

  if (!isStripeWebhookClaimResult(data)) {
    throw new Error("STRIPE_WEBHOOK_CLAIM_INVALID");
  }

  return data;
}

export async function completeStripeWebhookEvent(
  eventId: string,
  attemptCount: number
): Promise<boolean> {
  // Los webhooks de Stripe son procesos servidor-servidor.
  // No hay sesión de navegador ni token de autenticación de usuario.
  // Se utiliza el cliente de administrador de Supabase para invocar la RPC.
  const admin = createSupabaseAdmin();

  const { data, error } = await admin.rpc(
    "complete_stripe_webhook_event",
    {
      p_event_id: eventId,
      p_attempt_count: attemptCount,
    }
  );

  if (error) {
    throw error;
  }

  return data === true;
}

export async function failStripeWebhookEvent(
  eventId: string,
  attemptCount: number,
  errorMessage: string
): Promise<boolean> {
  // Los webhooks de Stripe son procesos servidor-servidor.
  // No hay sesión de navegador ni token de autenticación de usuario.
  // Se utiliza el cliente de administrador de Supabase para invocar la RPC.
  const admin = createSupabaseAdmin();

  const { data, error } = await admin.rpc(
    "fail_stripe_webhook_event",
    {
      p_event_id: eventId,
      p_attempt_count: attemptCount,
      p_error: errorMessage,
    }
  );

  if (error) {
    throw error;
  }

  return data === true;
}
// -----------------------------------------------------------------------------
// Stripe-only administrative repository operations.
// These functions are intended for verified server-side Stripe processing.
// Existing authenticated functions above remain unchanged.
// -----------------------------------------------------------------------------
export type StripeWorkspaceBillingAdminRecord = {
  workspace_id: string;
  plan: string;
  status: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
};
const STRIPE_WORKSPACE_BILLING_ADMIN_FIELDS =
  "workspace_id, plan, status, stripe_customer_id, stripe_subscription_id, subscription_status, current_period_end";
export async function getStripeWorkspaceBillingByCustomerId(
  stripeCustomerId: string,
): Promise<StripeWorkspaceBillingAdminRecord | null> {
  if (!stripeCustomerId.trim()) {
    throw new Error("STRIPE_CUSTOMER_ID_REQUIRED");
  }
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("workspace_billing")
    .select(STRIPE_WORKSPACE_BILLING_ADMIN_FIELDS)
    .eq("stripe_customer_id", stripeCustomerId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as StripeWorkspaceBillingAdminRecord | null;
}
export async function getStripeWorkspaceBillingByWorkspaceId(
  workspaceId: string,
): Promise<StripeWorkspaceBillingAdminRecord | null> {
  if (!workspaceId.trim()) {
    throw new Error("STRIPE_WORKSPACE_ID_REQUIRED");
  }
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("workspace_billing")
    .select(STRIPE_WORKSPACE_BILLING_ADMIN_FIELDS)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as StripeWorkspaceBillingAdminRecord | null;
}
export type StripeWorkspaceBillingAdminUpdate = {
  plan?: string;
  status?: string;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  subscriptionStatus?: string | null;
  currentPeriodEnd?: string | null;
};
export async function updateStripeWorkspaceBillingAdmin(
  workspaceId: string,
  input: StripeWorkspaceBillingAdminUpdate,
): Promise<void> {
  if (!workspaceId.trim()) {
    throw new Error("STRIPE_WORKSPACE_ID_REQUIRED");
  }
  const update: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (Object.prototype.hasOwnProperty.call(input, "plan")) {
    update.plan = input.plan;
  }
  if (Object.prototype.hasOwnProperty.call(input, "status")) {
    update.status = input.status;
  }
  if (Object.prototype.hasOwnProperty.call(input, "stripeCustomerId")) {
    update.stripe_customer_id = input.stripeCustomerId;
  }
  if (Object.prototype.hasOwnProperty.call(input, "stripeSubscriptionId")) {
    update.stripe_subscription_id = input.stripeSubscriptionId;
  }
  if (Object.prototype.hasOwnProperty.call(input, "subscriptionStatus")) {
    update.subscription_status = input.subscriptionStatus;
  }
  if (Object.prototype.hasOwnProperty.call(input, "currentPeriodEnd")) {
    update.current_period_end = input.currentPeriodEnd;
  }
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("workspace_billing")
    .update(update)
    .eq("workspace_id", workspaceId)
    .select("workspace_id")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("STRIPE_WORKSPACE_BILLING_NOT_FOUND");
  }
}
export type StripeCreditPurchaseInput = {
  userId: string;
  workspaceId: string;
  providerPaymentId: string;
  amountCents: number;
  currency: string;
  metadata?: Record<string, unknown>;
};
export type StripeCreditPurchaseResult = {
  purchaseId: string;
  idempotencyKey: string;
  status: "pending" | "completed";
};
export async function createStripeCreditPurchasePending(
  input: StripeCreditPurchaseInput,
): Promise<StripeCreditPurchaseResult> {
  if (
    !input.userId.trim() ||
    !input.workspaceId.trim() ||
    !input.providerPaymentId.trim()
  ) {
    throw new Error("STRIPE_CREDIT_PURCHASE_IDENTIFIERS_REQUIRED");
  }
  if (
    !Number.isSafeInteger(input.amountCents) ||
    input.amountCents <= 0
  ) {
    throw new Error("STRIPE_CREDIT_PURCHASE_AMOUNT_INVALID");
  }
  if (!/^[a-z]{3}$/i.test(input.currency)) {
    throw new Error("STRIPE_CREDIT_PURCHASE_CURRENCY_INVALID");
  }
  const admin = createSupabaseAdmin();
  const idempotencyKey =
    `stripe:credit-purchase:${input.providerPaymentId}`;
  const expectedAmount = Number(
    (input.amountCents / 100).toFixed(2),
  );
  const loadExisting = async () => {
    const { data, error } = await admin
      .from("credit_purchases")
      .select(
        "id, user_id, workspace_id, provider, provider_payment_id, amount, amount_cents, currency, status, idempotency_key",
      )
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (error) {
      throw error;
    }
    return data;
  };
  const resolveExisting = (purchase: any): StripeCreditPurchaseResult => {
    const samePurchase =
      purchase.user_id === input.userId &&
      purchase.workspace_id === input.workspaceId &&
      purchase.provider === "stripe" &&
      purchase.provider_payment_id === input.providerPaymentId &&
      Number(purchase.amount_cents) === input.amountCents &&
      Number(purchase.amount) === expectedAmount &&
      String(purchase.currency).toLowerCase() ===
        input.currency.toLowerCase();
    if (!samePurchase) {
      throw new Error("STRIPE_CREDIT_PURCHASE_IDEMPOTENCY_MISMATCH");
    }
    if (purchase.status === "failed" || purchase.status === "refunded") {
      throw new Error("STRIPE_CREDIT_PURCHASE_NOT_RETRYABLE");
    }
    if (
      purchase.status !== "pending" &&
      purchase.status !== "completed"
    ) {
      throw new Error("STRIPE_CREDIT_PURCHASE_STATUS_INVALID");
    }
    return {
      purchaseId: purchase.id,
      idempotencyKey,
      status: purchase.status,
    };
  };
  const existing = await loadExisting();
  if (existing) {
    return resolveExisting(existing);
  }
  const { data, error } = await admin
    .from("credit_purchases")
    .insert({
      user_id: input.userId,
      workspace_id: input.workspaceId,
      provider: "stripe",
      provider_payment_id: input.providerPaymentId,
      amount: expectedAmount,
      amount_cents: input.amountCents,
      currency: input.currency.toLowerCase(),
      status: "pending",
      idempotency_key: idempotencyKey,
      metadata: input.metadata ?? {},
    })
    .select(
      "id, user_id, workspace_id, provider, provider_payment_id, amount, amount_cents, currency, status, idempotency_key",
    )
    .single();
  if (error) {
    // Una solicitud concurrente puede haber insertado la misma compra.
    if (error.code === "23505") {
      const concurrentPurchase = await loadExisting();
      if (concurrentPurchase) {
        return resolveExisting(concurrentPurchase);
      }
    }
    throw error;
  }
  return resolveExisting(data);
}
export async function completeStripeCreditPurchase(
  idempotencyKey: string,
): Promise<void> {
  if (!idempotencyKey.trim()) {
    throw new Error("STRIPE_CREDIT_PURCHASE_IDEMPOTENCY_KEY_REQUIRED");
  }
  const admin = createSupabaseAdmin();
  const { data: purchase, error: lookupError } = await admin
    .from("credit_purchases")
    .select("id, status")
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  if (lookupError) {
    throw lookupError;
  }
  if (!purchase) {
    throw new Error("STRIPE_CREDIT_PURCHASE_NOT_FOUND");
  }
  if (purchase.status === "completed") {
    return;
  }
  if (purchase.status !== "pending") {
    throw new Error("STRIPE_CREDIT_PURCHASE_NOT_PENDING");
  }
  const { data, error } = await admin
    .from("credit_purchases")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
    })
    .eq("id", purchase.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    const { data: current, error: currentError } = await admin
      .from("credit_purchases")
      .select("status")
      .eq("id", purchase.id)
      .maybeSingle();
    if (currentError) {
      throw currentError;
    }
    if (current?.status !== "completed") {
      throw new Error("STRIPE_CREDIT_PURCHASE_COMPLETION_FAILED");
    }
  }
}