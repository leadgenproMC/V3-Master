"use client";

import { Activity, CalendarDays, MapPinned, Megaphone } from "lucide-react";
import type { DashboardSummary } from "../types/dashboard-summary.types";

interface DashboardMetricsProps {
  summary: DashboardSummary;
  locale: string;
}

export function DashboardMetrics({
  summary,
  locale,
}: DashboardMetricsProps) {
  const isEnglish = locale.toLowerCase().startsWith("en");

  const copy = isEnglish ? {
    title: "Workspace Summary",
    leads: "Registered leads",
    today: "today",
    thisWeek: "this week",
    campaigns: "Campaigns",
    activeCampaigns: "active",
    markets: "Recent market research",
    latestResearches: "Latest research shown",
    commitments: "Upcoming commitments",
    nextSevenDays: "In the next seven days",
  } : {
    title: "Resumen del workspace",
    leads: "Leads registrados",
    today: "hoy",
    thisWeek: "esta semana",
    campaigns: "Campañas",
    activeCampaigns: "activas",
    markets: "Mercados recientes",
    latestResearches: "Últimas investigaciones mostradas",
    commitments: "Próximos compromisos",
    nextSevenDays: "En los próximos siete días",
  };

  const numberFormat = new Intl.NumberFormat(locale);

  const leadsData = summary.leads.status === "available" ? summary.leads.data : undefined;
  const campaignsData = summary.campaigns.status === "available" ? summary.campaigns.data : undefined;
  const marketsData = summary.markets.status === "available" ? summary.markets.data : undefined;
  const agendaData = summary.agenda.status === "available" ? summary.agenda.data : undefined;

  return (
    <section className="grid gap-6 sm:grid-cols-2 xl:grid-cols-5" aria-label={copy.title}>
      <MetricCard
        icon={<Activity size={14} />}
        label={copy.leads}
        status={summary.leads.status}
        data={leadsData}
        todayLabel={typeof leadsData?.today === "number" ? leadsData.today : copy.today}
        thisWeekLabel={typeof leadsData?.thisWeek === "number" ? leadsData.thisWeek : copy.thisWeek}
        numberFormat={numberFormat}
      />
      <MetricCard
        icon={<Megaphone size={14} />}
        label={copy.campaigns}
        status={summary.campaigns.status}
        data={campaignsData}
        todayLabel={typeof campaignsData?.byStatus.active === "number" ? campaignsData.byStatus.active : 0}
        thisWeekLabel={copy.activeCampaigns}
        numberFormat={numberFormat}
      />
      <MetricCard
        icon={<MapPinned size={14} />}
        label={copy.markets}
        status={summary.markets.status}
        data={marketsData}
        todayLabel={typeof marketsData?.recentResearches?.length === "number" ? marketsData.recentResearches.length : 0}
        thisWeekLabel={copy.latestResearches}
        numberFormat={numberFormat}
      />
      <MetricCard
        icon={<CalendarDays size={14} />}
        label={copy.commitments}
        status={summary.agenda.status}
        data={agendaData}
        todayLabel={typeof agendaData?.entries?.length === "number" ? agendaData.entries.length : 0}
        thisWeekLabel={copy.nextSevenDays}
        numberFormat={numberFormat}
      />
    </section>
  );
}

function MetricCard({
  icon,
  label,
  status,
  data,
  todayLabel,
  thisWeekLabel,
  numberFormat,
}: {
  icon: React.ReactNode;
  label: string;
  status: string;
  data: any;
  todayLabel: number | string;
  thisWeekLabel: number | string;
  numberFormat: Intl.NumberFormat;
}) {
  const mainValue = typeof data === "number" ? numberFormat.format(data) : (data?.total ?? 0);
  const todayValue = typeof todayLabel === "number" ? numberFormat.format(todayLabel) : todayLabel;
  const thisWeekValue = typeof thisWeekLabel === "number" ? numberFormat.format(thisWeekLabel) : thisWeekLabel;

  return (
    <article className="border-l-2 border-white/10 py-2 pl-4">
      <div className="flex items-center gap-2 text-xs text-white/45">
        {icon} {label}
      </div>
      {status === "available" ? (
        <>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{mainValue}</p>
          <p className="mt-1 text-xs text-white/40">{todayValue} · {thisWeekValue}</p>
        </>
      ) : <p className="mt-3 text-sm text-amber-200/75">No data</p>}
    </article>
  );
}

function Unavailable({ message }: { message: string }) {
  return <p className="mt-3 text-sm text-amber-200/75">{message}</p>;
}
