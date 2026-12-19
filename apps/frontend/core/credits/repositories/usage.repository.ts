import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function reserveQuota(
  workspaceId: string,
  userId: string,
  resourceType: string,
  unitType: string,
  quantity: number,
  idempotencyKey: string,
  expiresInSeconds: number,
  sourceDomain: string | null,
  referenceId: string | null,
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

  const workspaceIdFromDb = member.workspace_id;

  const {
    data: plan,
    error: planError,
  } = await supabase
    .from("workspace_credit_sources")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("resource_type", resourceType)
    .eq("unit_type", unitType)
    .single();

  if (planError || !plan) {
    throw new Error("PLAN_NOT_FOUND");
  }

  const {
    data: existingEvent,
    error: existingEventError,
  } = await supabase
    .from("credit_events")
    .select("id")
    .eq("idempotency_key", idempotencyKey)
    .single();

  if (existingEvent) {
    return { granted: false, reason: "already_processed" };
  }

  const {
    data: newEvent,
    error: insertError,
  } = await supabase
    .from("credit_events")
    .insert([
      {
        idempotency_key: idempotencyKey,
        workspace_id: workspaceId,
        user_id: userId,
        resource_type: resourceType,
        unit_type: unitType,
        quantity: quantity,
        expires_in_seconds: expiresInSeconds,
        source_domain: sourceDomain,
        reference_id: referenceId,
        status: "active",
      },
    ])
    .select()
    .single();

  if (insertError || !newEvent) {
    throw new Error("GRANT_FAILED");
  }

  return {
    granted: true,
    eventId: newEvent.id,
  };
}

async function getUserCredits(
  userId: string,
  resourceType?: string,
): Promise<{ total: number; byWorkspace: Record<string, number> }> {
  const supabase = await createSupabaseServerClient();

  const { data: events, error } = await supabase
    .from("credit_events")
    .select("workspace_id, unit_type, amount")
    .eq("user_id", userId)
    .eq("source_type", resourceType || "general")
    .eq("wallet_type", "personal");

  const total = (events ?? []).reduce((sum, event) => sum + event.amount, 0);

  const byWorkspace: Record<string, number> = {};
  (events ?? []).forEach((event) => {
    byWorkspace[event.workspace_id] = (byWorkspace[event.workspace_id] || 0) + event.amount;
  });

  return { total, byWorkspace };
}

async function getUserCreditsByWorkspace(
  userId: string,
  workspaceId: string,
): Promise<number> {
  const supabase = await createSupabaseServerClient();

  const { data: events } = await supabase
    .from("credit_events")
    .select("amount")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .eq("source_type", "personal");

  return (events ?? []).reduce((sum, event) => sum + event.amount, 0);
}

async function getDailyPersonalCredits(
  userId: string,
): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().split("T")[0];

  const { data: events } = await supabase
    .from("credit_events")
    .select("amount")
    .eq("user_id", userId)
    .eq("wallet_type", "personal")
    .eq("source_type", "daily_grant")
    .eq("created_at", today);

  return (events ?? []).reduce((sum, event) => sum + event.amount, 0);
}

async function getWorkspaceDailyCredits(
  workspaceId: string,
): Promise<number> {
  const supabase = await createSupabaseServerClient();

  const { data: events } = await supabase
    .from("credit_events")
    .select("amount")
    .eq("workspace_id", workspaceId)
    .eq("wallet_type", "personal")
    .eq("source_type", "daily_grant");

  return (events ?? []).reduce((sum, event) => sum + event.amount, 0);
}