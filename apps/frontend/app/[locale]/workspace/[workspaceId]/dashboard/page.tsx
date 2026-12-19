import DashboardClient from "@/features/dashboard/components/DashboardClient";
import { getServerContext } from "@/core/context/server-context";
import { getDashboardSummaryApplication } from "@/features/dashboard/application/get-dashboard-summary.application";
import { getWorkspaceBillingSummaryApplication } from "@/features/dashboard/services/workspace-billing.service";
import { getPlannedCalendarAgendaEntries } from "@/features/calendar/repositories/calendar-entries.repository";
import { getWorkspaceCreditBalanceApplication } from "@/core/credits/application/get-workspace-credit-balance.application";
import { getCampaignStatusSummaryApplication } from "@/features/campaigns/application/get-campaign-status-summary.application";
import { getLeadMetricsApplication } from "@/features/lead-finder/application/get-lead-metrics.application";
import { getRecentMarketResearchSummaryApplication } from "@/features/markets/application/get-market-research.application";
import type { MarketResearchSummary } from "@/features/markets/contracts/market-research.schema";

interface DashboardPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function DashboardPage({
  params,
}: DashboardPageProps) {

  const { locale, workspaceId } = await params;
  const context = await getServerContext(workspaceId);
  const now = new Date();
  const from = now.toISOString();
  const to = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  let marketResearch: { researches: MarketResearchSummary[]; hasMore: boolean } | "restricted" | null = null;
  try {
    marketResearch = await getRecentMarketResearchSummaryApplication(context.workspaceId, context.userId);
  } catch (error) {
    if (error instanceof Error && error.message === "MARKET_RESEARCH_PREMIUM_REQUIRED") {
      marketResearch = "restricted";
    }
  }

  const [leadMetricsResult, campaignResult, creditResult, calendarResult, billing] = await Promise.allSettled([
    getLeadMetricsApplication(context.workspaceId, context.userId),
    getCampaignStatusSummaryApplication(context.workspaceId, context.userId),
    getWorkspaceCreditBalanceApplication(context.workspaceId, context.userId),
    getPlannedCalendarAgendaEntries(context.workspaceId, from, to),
    getWorkspaceBillingSummaryApplication(context.workspaceId, context.userId),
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

  return (
    <DashboardClient
      workspaceId={context.workspaceId}
      locale={locale}
      summary={summary}
      billing={billing.status === "fulfilled" ? billing.value : undefined}
    />
  );
}
