import type { CalendarAgendaEntry } from "@/features/calendar/contracts/calendar-entry.schema";
import type { CampaignStatusSummary } from "@/features/campaigns/types/campaign.types";
import type { LeadMetrics } from "@/features/lead-finder/types/lead-metrics.types";
import type { MarketResearchSummary } from "@/features/markets/contracts/market-research.schema";

export type DashboardSection<T> =
  | { status: "available"; data: T }
  | { status: "unavailable" };

export type DashboardMarketSection<T> =
  | DashboardSection<T>
  | { status: "restricted" };

export interface DashboardSummary {
  generatedAt: string;
  agendaRange: {
    from: string;
    to: string;
  };
  leads: DashboardSection<LeadMetrics>;
  campaigns: DashboardSection<CampaignStatusSummary>;
  credits: DashboardSection<number>;
  markets: DashboardMarketSection<{
    recentResearches: MarketResearchSummary[];
    hasMoreResearches: boolean;
  }>;
  agenda: DashboardSection<{
    entries: CalendarAgendaEntry[];
  }>;
}
