"use server";

import {
  getWorkspacePlanAndFeatures,
} from "@/core/billing/services/billing-entitlements.service";

import { getUser } from "@/core/auth/server/get-user";

import type {
  Plan,
} from "@/core/billing/types/billing.types";

export type WorkspacePermissions = {
  workspaceId: string;
  plan: Plan;
  features: string[];
};

export async function resolveWorkspacePermissions(
  workspaceId: string
): Promise<WorkspacePermissions> {

  const user = await getUser();

  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }

  // Eliminada doble consulta: usar getWorkspacePlanAndFeatures que obtiene ambos en una sola consulta
  const { plan, features } = await getWorkspacePlanAndFeatures(user.id, workspaceId);

  return {
    workspaceId,
    plan,
    features,
  };
}