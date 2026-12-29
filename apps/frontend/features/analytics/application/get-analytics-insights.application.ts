import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";
import type { AnalyticsOverview } from "../types/analytics.types";
import type { AnalyticsInsightsResult } from "../types/analytics-insights.types";
import { AnalyticsInsightsResultSchema } from "@/core/ai-engine/contracts/analytics-insights.contract";

export interface GetAnalyticsInsightsInput {
  workspaceId: string;
  overview: AnalyticsOverview;
  question?: string;
  language?: string;
}

export async function getAnalyticsInsightsApplication({
  workspaceId,
  overview,
  question,
  language,
}: GetAnalyticsInsightsInput): Promise<AnalyticsInsightsResult> {
  const metrics = {
    leads_total: overview.leadActivity.total,
    leads_today: overview.leadActivity.today,
    leads_this_week: overview.leadActivity.thisWeek,
    leads_this_month: overview.leadActivity.thisMonth,
    leads_new: overview.funnel.new,
    leads_contacted: overview.funnel.contacted,
    leads_qualified: overview.funnel.qualified,
    leads_won: overview.funnel.won,
    leads_lost: overview.funnel.lost,
    campaigns_total: overview.campaigns.total,
    campaigns_active: overview.campaigns.byStatus.active,
    campaigns_draft: overview.campaigns.byStatus.draft,
    campaigns_paused: overview.campaigns.byStatus.paused,
    campaigns_completed: overview.campaigns.byStatus.completed,
    campaigns_scheduled: overview.campaigns.byStatus.scheduled,
    conversion_to_won_percent: overview.conversionToWonPercent,
  };

  const tenantInfo = await getWorkspaceTenantInfo(workspaceId);

  const response = await analyzeWithAIEngineServer<AnalyticsInsightsResult>({
    workspace_id: workspaceId,
    tenant_type: tenantInfo.tenantType,
    owner_type: tenantInfo.ownerType,
    owner_id: tenantInfo.ownerId,
    capability: "analytics_insights",
    question:
      question?.trim() ||
      "Analiza el funnel y el estado de campañas. Resume patrones medidos y recomienda próximos pasos sin inferir causalidad.",
    context: {
      metrics,
      data_limitations: [
        "No hay eventos persistidos de aperturas, clics, respuestas ni ingresos por campaña.",
        "No atribuyas causas a cambios de conversión ni inventes benchmarks.",
      ],
    },
    language,
  });

  return AnalyticsInsightsResultSchema.parse(response.result);
}