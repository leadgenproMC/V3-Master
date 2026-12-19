import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";
import { dashboardStrategyResultSchema, type DashboardStrategyLanguage } from "../contracts/dashboard-strategy.contract";
import type { DashboardSummary } from "../types/dashboard-summary.types";
import { persistDashboardStrategyRecommendations } from "../repositories/dashboard-strategy.repository";

export async function getDashboardStrategyApplication(input: {
  workspaceId: string;
  userId: string;
  summary: DashboardSummary;
  language: DashboardStrategyLanguage;
}) {
  const metrics: Record<string, number> = {};
  const availableSections: string[] = [];
  const unavailableSections: string[] = [];

  if (input.summary.leads.status === "available") {
    availableSections.push("leads");
    metrics.leads_total = input.summary.leads.data.total;
    metrics.leads_today = input.summary.leads.data.today;
    metrics.leads_this_week = input.summary.leads.data.thisWeek;
    metrics.leads_this_month = input.summary.leads.data.thisMonth;
    metrics.leads_new = input.summary.leads.data.byStatus.new;
    metrics.leads_contacted = input.summary.leads.data.byStatus.contacted;
    metrics.leads_qualified = input.summary.leads.data.byStatus.qualified;
    metrics.leads_won = input.summary.leads.data.byStatus.won;
    metrics.leads_lost = input.summary.leads.data.byStatus.lost;
  } else {
    unavailableSections.push("leads");
  }

  if (input.summary.campaigns.status === "available") {
    availableSections.push("campaigns");
    metrics.campaigns_total = input.summary.campaigns.data.total;
    metrics.campaigns_active = input.summary.campaigns.data.byStatus.active;
    metrics.campaigns_scheduled = input.summary.campaigns.data.byStatus.scheduled;
    metrics.campaigns_paused = input.summary.campaigns.data.byStatus.paused;
    metrics.campaigns_draft = input.summary.campaigns.data.byStatus.draft;
    metrics.campaigns_completed = input.summary.campaigns.data.byStatus.completed;
  } else {
    unavailableSections.push("campaigns");
  }

  if (input.summary.credits.status === "available") {
    availableSections.push("credits");
    metrics.workspace_credits_available = input.summary.credits.data;
  } else {
    unavailableSections.push("credits");
  }

  if (input.summary.markets.status === "available") {
    availableSections.push("markets");
    metrics.markets_recent_researches_shown = input.summary.markets.data.recentResearches.length;
    metrics.markets_recent_queue_count = input.summary.markets.data.recentResearches
      .filter((research) => research.status === "queued").length;
    metrics.markets_recent_running_count = input.summary.markets.data.recentResearches
      .filter((research) => research.status === "running").length;
    metrics.markets_recent_partial_count = input.summary.markets.data.recentResearches
      .filter((research) => research.status === "partial").length;
    metrics.markets_recent_completed_count = input.summary.markets.data.recentResearches
      .filter((research) => research.status === "completed").length;
    metrics.markets_recent_failed_count = input.summary.markets.data.recentResearches
      .filter((research) => research.status === "failed").length;
    metrics.markets_recent_cancelled_count = input.summary.markets.data.recentResearches
      .filter((research) => research.status === "cancelled").length;
  } else {
    unavailableSections.push("markets");
  }

  if (input.summary.agenda.status === "available") {
    availableSections.push("agenda");
    metrics.calendar_upcoming_entries = input.summary.agenda.data.entries.length;
  } else {
    unavailableSections.push("agenda");
  }

  if (Object.keys(metrics).length === 0) {
    return {
      summary: input.language === "en"
        ? "No workspace indicators are currently available for a verifiable strategic assessment."
        : "Ahora no hay indicadores disponibles del workspace para elaborar una valoración estratégica verificable.",
      summary_evidence_keys: [],
      priorities: [],
    };
  }

  const tenantInfo = await getWorkspaceTenantInfo(input.workspaceId);

  const response = await analyzeWithAIEngineServer<unknown>({
    workspace_id: input.workspaceId,
    tenant_type: tenantInfo.tenantType,
    owner_type: tenantInfo.ownerType,
    owner_id: tenantInfo.ownerId,
    capability: "dashboard_strategy",
    question: input.language === "en"
      ? "Prioritize the workspace's strategic issues and propose the next concrete action using only available indicators."
      : "Prioriza los asuntos estratégicos del workspace y propone el siguiente paso concreto, usando solo los indicadores disponibles.",
    context: {
      metrics,
      available_sections: availableSections,
      unavailable_sections: unavailableSections,
      agenda_range: input.summary.agendaRange,
      generated_at: input.summary.generatedAt,
      response_language: input.language,
    },
    language: input.language,
  }).catch(() => {
    throw new Error("DASHBOARD_STRATEGY_ENGINE_UNAVAILABLE");
  });

  const parsedResult = dashboardStrategyResultSchema.parse(response.result);
  const metricKeys = new Set(Object.keys(metrics));
  const summaryIsSupported = parsedResult.summary_evidence_keys.length > 0
    && parsedResult.summary_evidence_keys.every((key) => metricKeys.has(key));
  const result = {
    summary: summaryIsSupported
      ? parsedResult.summary
      : input.language === "en"
        ? "Available indicators do not support a verifiable strategic summary."
        : "Los indicadores disponibles no permiten una síntesis estratégica verificable.",
    summary_evidence_keys: summaryIsSupported ? parsedResult.summary_evidence_keys : [],
    priorities: parsedResult.priorities.filter((priority) =>
      priority.evidence_keys.length > 0
      && priority.evidence_keys.every((key) => metricKeys.has(key))),
  };

  const persisted = await persistDashboardStrategyRecommendations({
    workspaceId: input.workspaceId,
    userId: input.userId,
    language: input.language,
    priorities: result.priorities,
  });
  if (persisted.length !== result.priorities.length) {
    throw new Error("DASHBOARD_STRATEGY_PERSISTENCE_INCOMPLETE");
  }

  return {
    ...result,
    priorities: result.priorities.map((priority, index) => ({
      ...priority,
      recommendation_id: persisted[index].recommendationId,
      accepted_at: null,
    })),
  };
}
