import { getServerContext } from "@/core/context/server-context";
import { getAnalyticsOverviewApplication } from "@/features/analytics/application/get-analytics-overview.application";
import AnalyticsDashboardClient from "@/features/analytics/components/AnalyticsDashboardClient";
import { getLeadMetricsApplication } from "@/features/lead-finder/application/get-lead-metrics.application";
import { getCampaignsApplication } from "@/features/campaigns/application/get-campaigns.application";

interface AnalyticsPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function AnalyticsPage({ params }: AnalyticsPageProps) {
  const { locale, workspaceId } = await params;
  const { userId } = await getServerContext(workspaceId);

  const [leadMetricsResult, campaignsResult] = await Promise.allSettled([
    getLeadMetricsApplication(workspaceId, userId),
    getCampaignsApplication(workspaceId, userId),
  ]);

  const overview = await getAnalyticsOverviewApplication({
    workspaceId,
    leadMetrics: leadMetricsResult.status === "fulfilled" ? leadMetricsResult.value : null,
    campaigns: campaignsResult.status === "fulfilled" ? campaignsResult.value : null,
  });

  return (
    <main className="min-h-full text-white">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <header className="border-b border-white/10 pb-5">
          <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
            Analytics
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            Rendimiento del workspace
          </h1>
          <p className="mt-2 text-sm text-white/50">
            Funnel de leads, estado de campañas e interpretación basada en datos disponibles.
          </p>
        </header>

        <AnalyticsDashboardClient overview={overview} />
      </div>
    </main>
  );
}


