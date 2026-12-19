import { getServerContext } from "@/core/context/server-context";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export async function GET() {
  const context =
    await getServerContext();

  const db =
    createSupabaseAdmin();

  const {
    data: events,
    error,
  } = await db
    .from("credit_events")
    .select(
      "type, amount, created_at, idempotency_key, metadata, operation_id, wallet_type, wallet_id, source"
    )
    .eq("wallet_id", context.workspaceId)
    .eq("wallet_type", "workspace")
    .order(
      "created_at",
      {
        ascending: false,
      }
    )
    .limit(100);

  if (error) {
    throw error;
  }

  const history =
    (events ?? []).map(
      (event: {
        type: string;
        amount: number | null;
        created_at: string;
        idempotency_key: string | null;
        metadata: Record<string, any> | null;
        operation_id: string | null;
        wallet_type: string;
        wallet_id: string;
        source: string;
      }) => ({
        type: event.type,
        amount: Number(event.amount ?? 0),
        previousBalance: null,
        newBalance: null,
        createdAt: event.created_at,
        reason: event.metadata?.reason ?? "",
        runId: event.metadata?.lead_generation_run_id ?? null,
        leadId: event.metadata?.lead_id ?? null,
        idempotencyKey: event.idempotency_key ?? null,
      })
    );

  return Response.json({
    history,
  });
}
