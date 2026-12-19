import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getWorkspaceContext,
} from "@/lib/workspace/getWorkspaceOrFail";
import type {
  Plan,
  Feature,
} from "@/core/billing/types/billing.types";
import {
  PLAN_FEATURE_MAP,
  isPlan,
} from "@/core/billing/catalog/plan-feature.catalog";
import {
  computeEffectivePlan,
  isSubscriptionEligible,
} from "@/core/billing/catalog/subscription-eligibility";
export type WorkspaceEntitlements = {
  plan: Plan;
  subscriptionStatus: string | null;
  effectivePlan: Plan;
  features: Feature[];
};
async function requireWorkspaceMembership(
  userId: string,
  workspaceId: string,
): Promise<void> {
  if (!userId) {
    throw new Error("USER_REQUIRED");
  }
  await getWorkspaceContext(userId, workspaceId);
}
/**
 * Resuelve el plan contractual y las funcionalidades efectivamente
 * autorizadas. Nunca modifica el plan almacenado.
 */
export async function getWorkspaceEntitlements(
  userId: string,
  workspaceId: string,
): Promise<WorkspaceEntitlements> {
  await requireWorkspaceMembership(userId, workspaceId);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("workspace_billing")
    .select("plan, subscription_status")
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
  const plan = data.plan as Plan;
  const subscriptionStatus =
    typeof data.subscription_status === "string"
      ? data.subscription_status
      : null;

  const eligibility = computeEffectivePlan(plan, subscriptionStatus);

  return {
    plan,
    subscriptionStatus,
    effectivePlan: eligibility.effectivePlan,
    features: PLAN_FEATURE_MAP[eligibility.effectivePlan],
  };
}
/**
 * Devuelve el plan contractual.
 * No debe utilizarse por sí solo para autorizar funcionalidades.
 */
export async function getWorkspacePlan(
  userId: string,
  workspaceId: string,
): Promise<Plan> {
  const entitlements = await getWorkspaceEntitlements(userId, workspaceId);
  return entitlements.plan;
}
/**
 * Devuelve exclusivamente las funcionalidades autorizadas.
 */
export async function getWorkspaceFeatures(
  userId: string,
  workspaceId: string,
): Promise<Feature[]> {
  const entitlements = await getWorkspaceEntitlements(userId, workspaceId);
  return entitlements.features;
}
/**
 * Conserva el contrato de retorno existente:
 * plan = plan contratado; features = permisos efectivos.
 */
export async function getWorkspacePlanAndFeatures(
  userId: string,
  workspaceId: string,
): Promise<{ plan: Plan; features: Feature[] }> {
  const entitlements = await getWorkspaceEntitlements(userId, workspaceId);
  return {
    plan: entitlements.plan,
    features: entitlements.features,
  };
}
