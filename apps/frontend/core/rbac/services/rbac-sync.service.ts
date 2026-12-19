import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  PLAN_FEATURE_MAP,
  isPlan,
} from "@/core/billing/catalog/plan-feature.catalog";
import {
  computeEffectivePlan,
} from "@/core/billing/catalog/subscription-eligibility";
import type {
  Plan,
} from "@/core/billing/types/billing.types";
export type WorkspaceBillingPermissions = {
  workspaceId: string;
  plan: Plan;
  features: string[];
};
/**
 * Resolución administrativa exclusiva para procesos internos
 * como Stripe Webhook y Stripe Recovery.
 *
 * No depende de cookies ni de la sesión de un usuario.
 * No sustituye la resolución autenticada utilizada por la aplicación.
 */
export async function refreshWorkspacePermissions(
  workspaceId: string,
): Promise<WorkspaceBillingPermissions> {
  if (!workspaceId) {
    throw new Error("WORKSPACE_ID_REQUIRED");
  }
  const supabase = createSupabaseAdmin();
  const { data: workspace, error: workspaceError } = await supabase
    .from("workspaces")
    .select("id")
    .eq("id", workspaceId)
    .maybeSingle();
  if (workspaceError) {
    throw workspaceError;
  }
  if (!workspace) {
    throw new Error("WORKSPACE_NOT_FOUND");
  }
  const { data: billing, error: billingError } = await supabase
    .from("workspace_billing")
    .select("plan, subscription_status")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (billingError) {
    throw billingError;
  }
  if (!billing) {
    throw new Error("WORKSPACE_BILLING_NOT_FOUND");
  }
  if (!isPlan(billing.plan)) {
    throw new Error("INVALID_WORKSPACE_PLAN");
  }
  const eligibility = computeEffectivePlan(billing.plan, billing.subscription_status);

  return {
    workspaceId,
    plan: billing.plan,
    features: PLAN_FEATURE_MAP[eligibility.effectivePlan],
  };
}
