import { getServerContext } from "@/core/context/server-context";
import { CreditService } from "@/core/credits/services/credit.service";
import { getUser } from "@/core/auth/server/get-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  localDateForTimezone,
  localDateForTimezoneInDays,
  dayBoundsInTimezone,
} from "@/core/credits/utils/date-utils";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");

  if (!workspaceId) {
    return Response.json(
      { error: "WORKSPACE_ID_REQUIRED" },
      { status: 400 },
    );
  }

  const context = await getServerContext(workspaceId);
  const user = await getUser();

  const supabase = await createSupabaseServerClient();

  /*
   * Tres carteras: personal, workspace y organización.
   * Cada una consultada independientemente con su RLS correspondiente.
   */

  // 1. Cartera personal (por user_id del autenticado)
  let personalBalance = 0;
  let personalCreditId: string | null = null;
  if (user) {
    const {
      data: personalCredits,
      error: personalCreditsError,
    } = await supabase
      .from("personal_credits")
      .select("id, balance")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!personalCreditsError && personalCredits) {
      personalBalance = Number(personalCredits.balance ?? 0);
      personalCreditId = personalCredits.id;
    }
  }

  // 2. Cartera del workspace (por workspace_id).
  // wallet_id en credit_events referencia workspaces.id (NO workspace_credits.id).
  // Para filtrar eventos de cartera se utiliza workspace_credit_id = workspace_credits.id.
  let workspaceBalance = 0;
  let walletId: string | null = null;
  const {
    data: walletData,
    error: walletDataError,
  } = await supabase
    .from("workspace_credits")
    .select("id, balance")
    .eq("workspace_id", context.workspaceId);

  if (walletDataError) {
    return Response.json(
      { error: "WORKSPACE_WALLET_FETCH_FAILED", detail: walletDataError.message },
      { status: 500 },
    );
  }

  if (!walletData || walletData.length === 0) {
    return Response.json(
      { error: "WORKSPACE_WALLET_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (walletData.length > 1) {
    return Response.json(
      { error: "WORKSPACE_WALLET_DUPLICATE" },
      { status: 409 },
    );
  }

  walletId = walletData[0].id;
  workspaceBalance = Number(walletData[0].balance ?? 0);

  // 3. Cartera organizativa (por organization_id del workspace)
  let organizationBalance = null;
  let organizationAuthorized = false;
  let organizationCreditId: string | null = null;

  const {
    data: workspaceData,
    error: workspaceDataError,
  } = await supabase
    .from("workspaces")
    .select("organization_id")
    .eq("id", context.workspaceId)
    .maybeSingle();

  if (!workspaceDataError && workspaceData?.organization_id && user) {
    // Validar autorización de uso de la cartera organizativa,
    // coherente con prepay_lead_generation_multiwallet:
    // requiere membresía en organization_members.
    const {
      data: orgMember,
      error: orgMemberError,
    } = await supabase
      .from("organization_members")
      .select("id")
      .eq("organization_id", workspaceData.organization_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!orgMemberError && orgMember) {
      organizationAuthorized = true;

      const {
        data: organizationCredits,
        error: organizationCreditsError,
      } = await supabase
        .from("organization_credits")
        .select("id, balance")
        .eq("organization_id", workspaceData.organization_id)
        .maybeSingle();

      if (!organizationCreditsError && organizationCredits) {
        organizationBalance = Number(organizationCredits.balance ?? 0);
        organizationCreditId = organizationCredits.id;
      }
    }
  }

  // Créditos existentes vía CreditService (para compatibilidad)
  const credits = await CreditService.getCredits(
    context.workspaceId,
    context.userId,
  );

  // Créditos iniciales: eventos de tipo initial_grant en la cartera Personal
  // (wallet_type = 'personal', personal_credit_id = PK de personal_credits).
  let initialCredits = 0;
  if (personalCreditId && user) {
    const {
      data: initialEvents,
      error: initialEventsError,
    } = await supabase
      .from("credit_events")
      .select("amount")
      .eq("personal_credit_id", personalCreditId)
      .eq("wallet_type", "personal")
      .eq("type", "grant")
      .eq("source", "initial_grant");

    if (initialEventsError) {
      return Response.json(
        { error: "INITIAL_EVENTS_FETCH_FAILED", detail: initialEventsError.message },
        { status: 500 },
      );
    }

    if (initialEvents) {
      for (const event of initialEvents) {
        initialCredits += Number(event.amount ?? 0);
      }
    }
  }

  // Créditos diarios concedidos (total histórico): eventos de tipo daily_grant
  // en la cartera Personal (wallet_type = 'personal', personal_credit_id = PK de personal_credits).
  let dailyCreditsTotal = 0;
  if (personalCreditId && user) {
    const {
      data: dailyEvents,
      error: dailyEventsError,
    } = await supabase
      .from("credit_events")
      .select("amount, created_at")
      .eq("personal_credit_id", personalCreditId)
      .eq("wallet_type", "personal")
      .eq("type", "grant")
      .eq("source", "daily_grant")
      .order("created_at", { ascending: false });

    if (dailyEventsError) {
      return Response.json(
        { error: "DAILY_EVENTS_FETCH_FAILED", detail: dailyEventsError.message },
        { status: 500 },
      );
    }

    if (dailyEvents) {
      for (const event of dailyEvents) {
        dailyCreditsTotal += Number(event.amount ?? 0);
      }
    }
  }

  // Promotional grants are counted across every wallet the user can access.
  let promotionalCredits = 0;
  let purchasedCredits = 0;
  if (personalCreditId && user) {
    const {
      data: personalGrantEvents,
      error: personalGrantEventsError,
    } = await supabase
      .from("credit_events")
      .select("amount, source")
      .eq("personal_credit_id", personalCreditId)
      .eq("wallet_type", "personal")
      .eq("type", "grant");
    if (personalGrantEventsError) {
      return Response.json(
        { error: "PERSONAL_GRANT_EVENTS_FETCH_FAILED", detail: personalGrantEventsError.message },
        { status: 500 },
      );
    }
    for (const event of personalGrantEvents ?? []) {
      const amount = Number(event.amount ?? 0);
      if (event.source === "promotion") {
        promotionalCredits += amount;
      } else if (event.source === "purchase") {
        purchasedCredits += amount;
      }
    }
  }
  if (walletId) {
    const {
      data: workspacePromotionEvents,
      error: workspacePromotionEventsError,
    } = await supabase
      .from("credit_events")
      .select("amount")
      .eq("workspace_credit_id", walletId)
      .eq("wallet_type", "workspace")
      .eq("type", "grant")
      .eq("source", "promotion");
    if (workspacePromotionEventsError) {
      return Response.json(
        { error: "WORKSPACE_PROMOTION_EVENTS_FETCH_FAILED", detail: workspacePromotionEventsError.message },
        { status: 500 },
      );
    }
    for (const event of workspacePromotionEvents ?? []) {
      promotionalCredits += Number(event.amount ?? 0);
    }
  }
  if (organizationAuthorized && organizationCreditId) {
    const {
      data: organizationPromotionEvents,
      error: organizationPromotionEventsError,
    } = await supabase
      .from("credit_events")
      .select("amount")
      .eq("organization_credit_id", organizationCreditId)
      .eq("wallet_type", "organization")
      .eq("type", "grant")
      .eq("source", "promotion");
    if (organizationPromotionEventsError) {
      return Response.json(
        { error: "ORGANIZATION_PROMOTION_EVENTS_FETCH_FAILED", detail: organizationPromotionEventsError.message },
        { status: 500 },
      );
    }
    for (const event of organizationPromotionEvents ?? []) {
      promotionalCredits += Number(event.amount ?? 0);
    }
  }  // Los importes se presentan como cantidades positivas (el ledger almacena negativos).
  let consumedCredits = 0;
  if (user) {
    // Consumos de cartera Personal
    if (personalCreditId) {
      const {
        data: personalConsumeEvents,
        error: personalConsumeError,
      } = await supabase
        .from("credit_events")
        .select("amount")
        .eq("personal_credit_id", personalCreditId)
        .eq("wallet_type", "personal")
        .eq("type", "consume");

      if (!personalConsumeError && personalConsumeEvents) {
        for (const event of personalConsumeEvents) {
          consumedCredits += Math.abs(Number(event.amount ?? 0));
        }
      }
    }

    // Consumos de cartera Workspace
    if (walletId) {
      const {
        data: workspaceConsumeEvents,
        error: workspaceConsumeError,
      } = await supabase
        .from("credit_events")
        .select("amount")
        .eq("workspace_credit_id", walletId)
        .eq("wallet_type", "workspace")
        .eq("type", "consume");

      if (!workspaceConsumeError && workspaceConsumeEvents) {
        for (const event of workspaceConsumeEvents) {
          consumedCredits += Math.abs(Number(event.amount ?? 0));
        }
      }
    }

    // Consumos de cartera Organización (solo si el usuario está autorizado)
    if (organizationAuthorized && organizationCreditId) {
      const {
        data: organizationConsumeEvents,
        error: organizationConsumeError,
      } = await supabase
        .from("credit_events")
        .select("amount")
        .eq("organization_credit_id", organizationCreditId)
        .eq("wallet_type", "organization")
        .eq("type", "consume");

      if (!organizationConsumeError && organizationConsumeEvents) {
        for (const event of organizationConsumeEvents) {
          consumedCredits += Math.abs(Number(event.amount ?? 0));
        }
      }
    }
  }

  // Concesión diaria: indicador binario +3 si existe concesión hoy.
  let dailyCredits = 0;
  let nextDailyGrantDate: string | null = null;

  const userTimezone = "Europe/Madrid";

  const today = localDateForTimezone(userTimezone);
  const { start: todayStart, end: todayEnd } = dayBoundsInTimezone(
    userTimezone,
    today,
  );
  const tomorrow = localDateForTimezoneInDays(userTimezone, 1);

  const {
    data: todayDailyEvents,
    error: todayDailyEventsError,
  } = await supabase
    .from("credit_events")
    .select("amount, created_at")
    .eq("personal_credit_id", personalCreditId)
    .eq("wallet_type", "personal")
    .eq("type", "grant")
    .eq("source", "daily_grant")
    .gte("created_at", todayStart.toISOString())
    .lt("created_at", todayEnd.toISOString());

    if (todayDailyEventsError) {
    return Response.json(
      {
        error: "DAILY_EVENTS_TODAY_FETCH_FAILED",
        detail: todayDailyEventsError.message,
      },
      { status: 500 },
    );
  }

  if (todayDailyEvents && todayDailyEvents.length > 0) {
    dailyCredits = todayDailyEvents.reduce(
      (total, event) => total + Number(event.amount ?? 0),
      0,
    );
    nextDailyGrantDate = tomorrow;
  } else {
    nextDailyGrantDate = today;
  }

  // Próxima concesión promocional (FIRST_99_2026).
  let nextPromotionGrantDate: string | null = null;
  let nextPromotionAmount: number | null = null;

  if (user) {
    const {
      data: promotionGrants,
      error: promotionGrantsError,
    } = await supabase
      .from("user_promotion_grants")
      .select("grant_month, amount")
      .eq("user_id", context.userId)
      .order("grant_month", { ascending: true });

    if (!promotionGrantsError && promotionGrants) {
      const grantedMonths = new Set(
        promotionGrants.map((g) => g.grant_month),
      );

      const {
        data: entitlement,
        error: entitlementError,
      } = await supabase
        .from("user_promotion_entitlements")
        .select(`
          started_at,
          promotions (
            id,
            code,
            name,
            monthly_credits,
            duration_months,
            starts_at,
            ends_at
          )
        `)
        .eq("user_id", user.id)
        .eq("active", true)
        .order("started_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!entitlementError && entitlement) {
        const promotionData =
          Array.isArray(entitlement.promotions)
            ? entitlement.promotions[0]
            : entitlement.promotions;

        const startedAt = entitlement.started_at
          ? new Date(entitlement.started_at)
          : null;
        const durationMonths = promotionData?.duration_months ?? 0;
        const monthlyCredits = promotionData?.monthly_credits ?? 0;

        if (startedAt && durationMonths > 0 && monthlyCredits > 0) {
          for (let i = 0; i < durationMonths; i++) {
            const monthDate = new Date(startedAt);
            monthDate.setMonth(monthDate.getMonth() + i);
            const monthKey = monthDate.toISOString().split("T")[0].substring(0, 7);

            if (!grantedMonths.has(monthKey)) {
              nextPromotionGrantDate = `${monthKey}-01`;
              nextPromotionAmount = monthlyCredits;
              break;
            }
          }
        }
      }
    }
  }

  // Saldo disponible: Personal + Workspace + Organización (si autorizada).
  const spendableBalance =
    personalBalance +
    workspaceBalance +
    (organizationAuthorized ? Number(organizationBalance ?? 0) : 0);
  const gapNoReconciliado =
    credits.balance !== null
      ? credits.balance - spendableBalance
      : null;

  let promotion = null;

  if (user) {
    const {
      data: entitlement,
      error: entitlementError,
    } = await supabase
      .from("user_promotion_entitlements")
      .select(`
        id,
        user_id,
        promotion_id,
        promotion_rank,
        started_at,
        active,
        promotions (
          id,
          code,
          name,
          monthly_credits,
          duration_months,
          starts_at,
          ends_at
        )
      `)
      .eq("user_id", user.id)
      .eq("active", true)
      .order("started_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (entitlementError) {
      return Response.json(
        { error: "PROMOTION_FETCH_FAILED", detail: entitlementError.message },
        { status: 500 },
      );
    }

    if (entitlement) {
      const promotionData =
        Array.isArray(entitlement.promotions)
          ? entitlement.promotions[0]
          : entitlement.promotions;

      promotion = {
        eligible: true,
        id: entitlement.id,
        code: promotionData?.code ?? null,
        name: promotionData?.name ?? null,
        promotionRank: entitlement.promotion_rank,
        monthlyCredits: promotionData?.monthly_credits ?? null,
        durationMonths: promotionData?.duration_months ?? null,
        startedAt: entitlement.started_at,
        expiresAt: promotionData?.ends_at ?? null,
        nextGrantDate: nextPromotionGrantDate,
        nextGrantAmount: nextPromotionAmount,
      };
    }
  }

  return Response.json({
    personalBalance,
    workspaceBalance,
    organizationBalance,
    balance: spendableBalance,
    spendableBalance,
    initialCredits,
    promotionalCredits,
    purchasedCredits,
    dailyCredits,
    dailyCreditsTotal,
    consumedCredits,
    gapNoReconciliado,
    nextDailyGrantDate,
    nextPromotionGrantDate,
    nextPromotionAmount,
    promotion: promotion ?? {
      eligible: false,
    },
  });
}
