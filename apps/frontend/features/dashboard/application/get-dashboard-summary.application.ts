import type { CalendarAgendaEntry } from "@/features/calendar/contracts/calendar-entry.schema";
import type { CampaignStatusSummary } from "@/features/campaigns/types/campaign.types";
import type { LeadMetrics } from "@/features/lead-finder/types/lead-metrics.types";
import type { MarketResearchSummary } from "@/features/markets/contracts/market-research.schema";
import type { DashboardSection, DashboardSummary } from "../types/dashboard-summary.types";

interface GetDashboardSummaryInput {
  workspaceId: string;
  now?: Date;
  leadMetrics: LeadMetrics | null;
  campaignStatus: CampaignStatusSummary | null;
  credits: number | null;
  marketResearch: { researches: MarketResearchSummary[]; hasMore: boolean } | "restricted" | null;
  calendarEntries: CalendarAgendaEntry[] | null;
}

function unavailable<T>(): DashboardSection<T> {
  return { status: "unavailable" };
}

export async function getDashboardSummaryApplication({
  workspaceId,
  now = new Date(),
  leadMetrics,
  campaignStatus,
  credits,
  marketResearch,
  calendarEntries,
}: GetDashboardSummaryInput): Promise<DashboardSummary> {
  const from = now.toISOString();
  const to = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const leads: DashboardSummary["leads"] = leadMetrics
    ? { status: "available", data: leadMetrics }
    : unavailable();

  const campaigns: DashboardSummary["campaigns"] = campaignStatus
    ? { status: "available", data: campaignStatus }
    : unavailable();

  const creditsSection: DashboardSummary["credits"] = credits !== null
    ? { status: "available", data: credits }
    : unavailable();

  const markets: DashboardSummary["markets"] =
    typeof marketResearch === "object" && marketResearch !== null
      ? {
          status: "available",
          data: {
            recentResearches: marketResearch.researches,
            hasMoreResearches: marketResearch.hasMore,
          },
        }
      : marketResearch === "restricted"
        ? { status: "restricted" }
        : unavailable();

  const agenda: DashboardSummary["agenda"] = calendarEntries
    ? { status: "available", data: { entries: calendarEntries } }
    : unavailable();

  return {
    generatedAt: now.toISOString(),
    agendaRange: { from, to },
    leads,
    campaigns,
    credits: creditsSection,
    markets,
    agenda,
  };
}
