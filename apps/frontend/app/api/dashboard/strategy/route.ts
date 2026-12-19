import { getServerContext } from "@/core/context/server-context";
import { getDashboardStrategyApplication } from "@/features/dashboard/application/get-dashboard-strategy.application";
import { getDashboardSummaryApplication } from "@/features/dashboard/application/get-dashboard-summary.application";
import { dashboardStrategyRequestSchema } from "@/features/dashboard/contracts/dashboard-strategy.contract";
import { getWorkspaceFeatures } from "@/core/billing/services/billing-entitlements.service";
import { getPlannedCalendarAgendaEntries } from "@/features/calendar/repositories/calendar-entries.repository";
import { getWorkspaceCreditBalanceApplication } from "@/core/credits/application/get-workspace-credit-balance.application";
import { getCampaignStatusSummaryApplication } from "@/features/campaigns/application/get-campaign-status-summary.application";
import { getLeadMetricsApplication } from "@/features/lead-finder/application/get-lead-metrics.application";
import { getRecentMarketResearchSummaryApplication } from "@/features/markets/application/get-market-research.application";
import type { MarketResearchSummary } from "@/features/markets/contracts/market-research.schema";

const privateResponseHeaders = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsedBody = dashboardStrategyRequestSchema.safeParse(body);
    if (!parsedBody.success) {
      return Response.json(
        { ok: false, error: "DASHBOARD_STRATEGY_REQUEST_INVALID" },
        { status: 400, headers: privateResponseHeaders },
      );
    }

    const language =
      typeof body === "object" &&
      body !== null &&
      typeof (body as Record<string, unknown>).language === "string"
        ? (() => {
            const lang = (body as Record<string, unknown>).language;
            return lang === "en" || lang === "es" ? lang : "es";
          })()
        : "es";

    const context = await getServerContext(parsedBody.data.workspaceId);
    const features = await getWorkspaceFeatures(context.userId, context.workspaceId);
    if (!features.includes("ai.generate")) {
      return Response.json(
        { ok: false, error: "FEATURE_NOT_AVAILABLE" },
        { status: 403, headers: privateResponseHeaders },
      );
    }

    if (!process.env.AI_ENGINE_DASHBOARD_STRATEGY_TOKEN) {
      return Response.json(
        { ok: false, error: "DASHBOARD_STRATEGY_NOT_CONFIGURED" },
        { status: 503, headers: privateResponseHeaders },
      );
    }

    const from = new Date().toISOString();
    const to = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    let marketResearch: { researches: MarketResearchSummary[]; hasMore: boolean } | "restricted" | null = null;
    try {
      marketResearch = await getRecentMarketResearchSummaryApplication(context.workspaceId, context.userId);
    } catch (error) {
      if (error instanceof Error && error.message === "MARKET_RESEARCH_PREMIUM_REQUIRED") {
        marketResearch = "restricted";
      }
    }

    const [leadMetricsResult, campaignResult, creditResult, calendarResult] = await Promise.allSettled([
      getLeadMetricsApplication(context.workspaceId, context.userId),
      getCampaignStatusSummaryApplication(context.workspaceId, context.userId),
      getWorkspaceCreditBalanceApplication(context.workspaceId, context.userId),
      getPlannedCalendarAgendaEntries(context.workspaceId, from, to),
    ]);

    const summary = await getDashboardSummaryApplication({
      workspaceId: context.workspaceId,
      now: new Date(),
      leadMetrics: leadMetricsResult.status === "fulfilled" ? leadMetricsResult.value : null,
      campaignStatus: campaignResult.status === "fulfilled" ? campaignResult.value : null,
      credits: creditResult.status === "fulfilled" ? creditResult.value : null,
      marketResearch,
      calendarEntries: calendarResult.status === "fulfilled" ? calendarResult.value : null,
    });
    const strategy = await getDashboardStrategyApplication({
      workspaceId: context.workspaceId,
      userId: context.userId,
      summary,
      language,
    });

    return Response.json({ ok: true, strategy }, { headers: privateResponseHeaders });
  } catch (error) {
    console.error("GENERATE DASHBOARD STRATEGY ERROR");
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHENTICATED"
      ? 401
      : message === "WORKSPACE_NOT_FOUND"
        ? 404
        : 500;
    return Response.json(
      {
        ok: false,
        error: message === "UNAUTHENTICATED"
          ? "UNAUTHENTICATED"
          : message === "WORKSPACE_NOT_FOUND"
            ? "WORKSPACE_NOT_FOUND"
            : "DASHBOARD_STRATEGY_FAILED",
      },
      { status, headers: privateResponseHeaders },
    );
  }
}
