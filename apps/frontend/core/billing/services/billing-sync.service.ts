import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { isPlan } from "@/core/billing/catalog/plan-feature.catalog";
export async function syncWorkspaceBilling(
  workspaceId: string,
  _userId: string,
) {
  if (!workspaceId) {
    throw new Error("WORKSPACE_ID_REQUIRED");
  }
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from("workspace_billing")
    .select("plan")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("WORKSPACE_BILLING_NOT_FOUND");
  }
  if (!isPlan(data.plan)) {
    throw new Error("INVALID_WORKSPACE_PLAN");
  }
  const { data: updatedWorkspace, error: updateError } = await supabase
    .from("workspaces")
    .update({
      plan: data.plan,
      updated_at: new Date().toISOString(),
    })
    .eq("id", workspaceId)
    .select("id")
    .maybeSingle();
  if (updateError) {
    throw updateError;
  }
  if (!updatedWorkspace) {
    throw new Error("WORKSPACE_NOT_FOUND");
  }
  return {
    workspaceId,
    plan: data.plan,
  };
}
