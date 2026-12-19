import {
  getServerContext,
} from "@/core/context/server-context";

import {
  getAnalyticsOverviewApplication,
} from "@/features/analytics/application/get-analytics-overview.application";

import {
  validateAnalyticsOverviewQuery,
} from "@/features/analytics/dto/analytics.dto";
import { getLeadMetricsApplication } from "@/features/lead-finder/application/get-lead-metrics.application";
import { getCampaignsApplication } from "@/features/campaigns/application/get-campaigns.application";

export async function GET(request: Request) {
  try {
    const { workspaceId, userId } = await getServerContext();

    const { searchParams } = new URL(request.url);

    const rawQuery = {
      period: searchParams.get("period") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
    };

    const { period } =
      validateAnalyticsOverviewQuery(rawQuery);

    const [leadMetricsResult, campaignsResult] = await Promise.allSettled([
      getLeadMetricsApplication(workspaceId, userId),
      getCampaignsApplication(workspaceId, userId),
    ]);

    const overview = await getAnalyticsOverviewApplication({
      workspaceId,
      leadMetrics: leadMetricsResult.status === "fulfilled" ? leadMetricsResult.value : null,
      campaigns: campaignsResult.status === "fulfilled" ? campaignsResult.value : null,
    });

    return Response.json({
      ok: true,
      overview,
      period,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error(
      "GET ANALYTICS OVERVIEW ERROR",
      error
    );

    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "ANALYTICS_OVERVIEW_FAILED",
      },
      {
        status: 500,
      }
    );
  }
}
