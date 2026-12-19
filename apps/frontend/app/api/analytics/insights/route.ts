import {
  getServerContext,
} from "@/core/context/server-context";

import {
  getAnalyticsInsightsApplication,
} from "@/features/analytics/application/get-analytics-insights.application";
import {
  getAnalyticsOverviewApplication,
} from "@/features/analytics/application/get-analytics-overview.application";

import {
  validateAnalyticsInsightsQuery,
} from "@/features/analytics/dto/analytics.dto";
import { getLeadMetricsApplication } from "@/features/lead-finder/application/get-lead-metrics.application";
import { getCampaignsApplication } from "@/features/campaigns/application/get-campaigns.application";

export async function POST(request: Request) {
  try {
    const { workspaceId, userId } = await getServerContext();

    const body = await request.json().catch(() => ({}));

    const { question, language } =
      validateAnalyticsInsightsQuery(body);

    const [leadMetricsResult, campaignsResult] = await Promise.allSettled([
      getLeadMetricsApplication(workspaceId, userId),
      getCampaignsApplication(workspaceId, userId),
    ]);

    const overview = await getAnalyticsOverviewApplication({
      workspaceId,
      leadMetrics: leadMetricsResult.status === "fulfilled" ? leadMetricsResult.value : null,
      campaigns: campaignsResult.status === "fulfilled" ? campaignsResult.value : null,
    });
    const insights = await getAnalyticsInsightsApplication({
      workspaceId,
      overview,
      question,
      language,
    });

    return Response.json({
      ok: true,
      insights,
    });
  } catch (error) {
    console.error(
      "GENERATE ANALYTICS INSIGHTS ERROR",
      error
    );

    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "ANALYTICS_INSIGHTS_FAILED",
      },
      {
        status: 500,
      }
    );
  }
}
