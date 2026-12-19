import { createSupabaseAdmin } from "@/lib/supabase/admin";

import type {
  UserPromotionEntitlement,
  UserPromotionGrant,
} from "@/promotions/types/promotion.types";

const db =
  createSupabaseAdmin();

export async function getUserPromotion(
  userId: string
): Promise<UserPromotionEntitlement | null> {

  const {
    data,
    error,
  } =
    await db
      .from("user_promotion_entitlements")
      .select("*")
      .eq("user_id", userId)
      .eq("promotion_code", "FIRST_99_2026")
      .maybeSingle();

  if (error) {
    throw error;
  }

  return data as UserPromotionEntitlement | null;

}


/**
 * Asignar al usuario a la promoción FIRST_99_2026.
 *
 * Usa la función SQL assign_first_99_promotion que:
 *  - Serializa la asignación con pg_advisory_xact_lock (segura ante concurrencia)
 *  - Es idempotente: si el usuario ya tiene la promoción, la devuelve
 *  - Limita a 99 usuarios (promotion_rank 1-99)
 *  - Retorna NULL si la promoción está agotada
 */
export async function assignFirst99Promotion(
  userId: string,
  workspaceId: string,
  assignedAt?: string | null
): Promise<UserPromotionEntitlement | null> {

  const {
    data,
    error,
  } = await db.rpc(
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

  return data as UserPromotionEntitlement | null;

}


export async function getPromotionGrants(
  entitlementId: string
): Promise<UserPromotionGrant[]> {

  const {
    data,
    error,
  } =
    await db
      .from("user_promotion_grants")
      .select("*")
      .eq(
        "promotion_entitlement_id",
        entitlementId
      )
      .order(
        "grant_month",
        {
          ascending: false,
        }
      );

  if (error) {
    throw error;
  }

  return data as UserPromotionGrant[];

}


export async function grantPromotionMonthlyCredits(
  userId: string,
  workspaceId: string
): Promise<number | null> {

  const {
    data,
    error,
  } =
    await db.rpc(
      "grant_promotion_monthly_credits",
      {
        p_user_id:
          userId,

        p_workspace_id:
          workspaceId,
      }
    );

  if (error) {
    throw error;
  }

  return data as number | null;

}
