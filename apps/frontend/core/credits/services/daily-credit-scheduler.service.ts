import { createSupabaseAdmin } from "@/lib/supabase/admin";
/**
 * Coordina las concesiones diarias personales y las mensualidades
 * promocionales FIRST_99_2026.
 *
 * Las RPC de Supabase mantienen la autoridad sobre elegibilidad,
 * periodos, importes e idempotencia.
 */
export class DailyCreditScheduler {
  private static readonly PAGE_SIZE = 1000;
  private static readonly BATCH_SIZE = 100;
  static async runDailyGrants(): Promise<{
    processed: number;
    granted: number;
    skipped: number;
    errors: Array<{ userId: string; error: string }>;
  }> {
    const db = createSupabaseAdmin();
    const allUserIds: string[] = [];
    let lastUserId: string | null = null;
    // Leer todas las cuentas antes de ejecutar concesiones.
    for (;;) {
      let query = db
        .from("personal_accounts")
        .select("user_id");
      if (lastUserId !== null) {
        query = query.gt("user_id", lastUserId);
      }
      const {
        data: personalAccounts,
        error: accountsError,
      } = await query
        .order("user_id", { ascending: true })
        .limit(DailyCreditScheduler.PAGE_SIZE);
      if (accountsError) {
        throw accountsError;
      }
      const page = (personalAccounts ?? []) as Array<{
        user_id: string | null;
      }>;
      allUserIds.push(
        ...page
          .map((account) => account.user_id)
          .filter(
            (userId): userId is string =>
              typeof userId === "string" && userId.length > 0
          )
      );
      if (page.length < DailyCreditScheduler.PAGE_SIZE) {
        break;
      }
      const nextCursor = page[page.length - 1]?.user_id;
      if (
        typeof nextCursor !== "string" ||
        nextCursor.length === 0
      ) {
        throw new Error(
          "Daily credit scheduler: invalid user_id cursor"
        );
      }
      lastUserId = nextCursor;
    }
    const userIds = [...new Set(allUserIds)];
    let granted = 0;
    const errors: Array<{ userId: string; error: string }> = [];
    // Concesiones diarias personales.
    for (
      let i = 0;
      i < userIds.length;
      i += DailyCreditScheduler.BATCH_SIZE
    ) {
      const batch = userIds.slice(
        i,
        i + DailyCreditScheduler.BATCH_SIZE
      );
      const results = await Promise.all(
        batch.map(async (userId) => {
          try {
            const { error } = await db.rpc(
              "grant_daily_credits",
              { p_user_id: userId }
            );
            if (error) {
              return {
                userId,
                success: false,
                error: error.message,
              };
            }
            return {
              userId,
              success: true,
              error: null,
            };
          } catch (error) {
            return {
              userId,
              success: false,
              error: error instanceof Error
                ? error.message
                : String(error),
            };
          }
        })
      );
      for (const result of results) {
        if (result.success) {
          granted += 1;
        } else {
          errors.push({
            userId: result.userId,
            error: result.error ?? "UNKNOWN_ERROR",
          });
        }
      }
      if (i + DailyCreditScheduler.BATCH_SIZE < userIds.length) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    return {
      processed: userIds.length,
      granted,
      skipped: userIds.length - granted,
      errors,
    };
  }
  /**
   * Procesa exclusivamente las concesiones promocionales FIRST_99_2026.
   * No ejecuta ni consulta concesiones diarias.
   */
  static async runPromotionGrants(): Promise<{
    processed: number;
    rpcSucceeded: number;
    errors: Array<{
      userId: string;
      workspaceId: string;
      error: string;
    }>;
  }> {
    const db = createSupabaseAdmin();
    const {
      data: entitlements,
      error: queryError,
    } = await db
      .from("user_promotion_entitlements")
      .select("user_id, workspace_id")
      .eq("promotion_code", "FIRST_99_2026")
      .eq("active", true);
    if (queryError) {
      throw queryError;
    }
    const targets = new Map<
      string,
      { userId: string; workspaceId: string }
    >();
    for (const entitlement of entitlements ?? []) {
      const userId = entitlement.user_id;
      const workspaceId = entitlement.workspace_id;
      if (
        typeof userId !== "string" ||
        userId.length === 0 ||
        typeof workspaceId !== "string" ||
        workspaceId.length === 0
      ) {
        continue;
      }
      targets.set(`${userId}:${workspaceId}`, {
        userId,
        workspaceId,
      });
    }
    const uniqueTargets = [...targets.values()];
    const errors: Array<{
      userId: string;
      workspaceId: string;
      error: string;
    }> = [];
    let rpcSucceeded = 0;
    for (
      let i = 0;
      i < uniqueTargets.length;
      i += DailyCreditScheduler.BATCH_SIZE
    ) {
      const batch = uniqueTargets.slice(
        i,
        i + DailyCreditScheduler.BATCH_SIZE
      );
      const results = await Promise.all(
        batch.map(async (target) => {
          try {
            const { error } = await db.rpc(
              "grant_promotion_monthly_credits",
              {
                p_user_id: target.userId,
                p_workspace_id: target.workspaceId,
              }
            );
            return {
              ...target,
              success: !error,
              error: error?.message ?? null,
            };
          } catch (error) {
            return {
              ...target,
              success: false,
              error: error instanceof Error
                ? error.message
                : String(error),
            };
          }
        })
      );
      for (const result of results) {
        if (result.success) {
          rpcSucceeded += 1;
        } else {
          errors.push({
            userId: result.userId,
            workspaceId: result.workspaceId,
            error: result.error ?? "UNKNOWN_ERROR",
          });
          console.error(
            "PROMOTION_GRANT_ERROR",
            result.userId,
            result.workspaceId,
            result.error
          );
        }
      }
      if (i + DailyCreditScheduler.BATCH_SIZE < uniqueTargets.length) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    return {
      processed: uniqueTargets.length,
      rpcSucceeded,
      errors,
    };
  }
}