"use client";

import { useState } from "react";
import {
  Activity,
  Megaphone,
  Sparkles,
  Target,
  Users,
  TrendingUp,
  TrendingDown,
  Clock,
  BarChart3,
  Mail,
  MessageCircle,
  Share2,
} from "lucide-react";

import type { AnalyticsOverview } from "../types/analytics.types";
import type { AnalyticsInsightsResult } from "../types/analytics-insights.types";
import type { FunnelData } from "../types/analytics-domain.types";

interface AnalyticsDashboardClientProps {
  overview: AnalyticsOverview;
}

type LeadPeriod = "today" | "thisWeek" | "thisMonth";

const leadPeriodLabels: Record<LeadPeriod, string> = {
  today: "Hoy",
  thisWeek: "7 días",
  thisMonth: "30 días",
};

const funnelStages = [
  { key: "new", label: "Nuevos", color: "bg-sky-400", icon: Users },
  { key: "contacted", label: "Contactados", color: "bg-cyan-400", icon: Mail },
  { key: "qualified", label: "Cualificados", color: "bg-emerald-400", icon: Target },
  { key: "won", label: "Ganados", color: "bg-lime-400", icon: TrendingUp },
  { key: "lost", label: "Perdidos", color: "bg-rose-400", icon: TrendingDown },
] as const;

const campaignStates = [
  { key: "active", label: "Activas", color: "text-emerald-300", icon: BarChart3 },
  { key: "draft", label: "Borrador", color: "text-white/70", icon: Mail },
  { key: "scheduled", label: "Programadas", color: "text-sky-300", icon: Clock },
  { key: "paused", label: "Pausadas", color: "text-amber-300", icon: MessageCircle },
  { key: "completed", label: "Completadas", color: "text-white/50", icon: Share2 },
] as const;

const metricLabels: Record<string, string> = {
  leads_total: "Leads totales",
  leads_today: "Leads hoy",
  leads_this_week: "Leads en 7 días",
  leads_this_month: "Leads en 30 días",
  leads_new: "Leads nuevos",
  leads_contacted: "Leads contactados",
  leads_qualified: "Leads cualificados",
  leads_won: "Leads ganados",
  leads_lost: "Leads perdidos",
  campaigns_total: "Campañas totales",
  campaigns_active: "Campañas activas",
  campaigns_draft: "Campañas en borrador",
  campaigns_paused: "Campañas pausadas",
  campaigns_completed: "Campañas completadas",
  campaigns_scheduled: "Campañas programadas",
  conversion_to_won_percent: "Conversión a ganado",
};

function formatNumber(value: number): string {
  return value.toLocaleString("es-ES");
}

function formatPercent(value: number | null): string {
  if (value === null) return "—";
  return `${value}%`;
}

function MetricCard({
  icon: Icon,
  label,
  value,
  subtitle,
  accentColor,
  trend,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  subtitle: string;
  accentColor: string;
  trend?: { label: string; value: number | null; positive: boolean };
}) {
  return (
    <article className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.02] text-white/60">
          <Icon size={14} strokeWidth={1.7} />
        </div>
        {trend && (
          <span className={`text-[10px] font-medium ${
            trend.positive ? "text-emerald-400" : "text-rose-400"
          }`}>
            {trend.positive ? "▲" : "▼"} {trend.value !== null ? `${Math.abs(trend.value)}%` : "—"}
          </span>
        )}
      </div>
      <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums text-white">
        {value}
      </p>
      <p className="mt-1 text-xs text-white/40">
        {subtitle}
      </p>
    </article>
  );
}

function FunnelBar({
  stage,
  count,
  maxValue,
  total,
}: {
  stage: (typeof funnelStages)[number];
  count: number;
  maxValue: number;
  total: number;
}) {
  const percentage = total > 0 ? Math.round((count / total) * 100) : 0;

  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)_48px] items-center gap-3">
      <div className="flex items-center gap-2 text-xs">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.02] text-white/50">
          <stage.icon size={10} strokeWidth={1.5} />
        </span>
        <span className="text-white/60">{stage.label}</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${stage.label}: ${count}`}
        aria-valuemin={0}
        aria-valuemax={maxValue}
        aria-valuenow={count}
        className="h-2 overflow-hidden rounded-full bg-white/[0.06]"
      >
        <div
          className={`h-full rounded-full ${stage.color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="text-right text-xs tabular-nums text-white/75">
        {formatNumber(count)} ({percentage}%)
      </span>
    </div>
  );
}

export default function AnalyticsDashboardClient({
  overview,
}: AnalyticsDashboardClientProps) {
  const [leadPeriod, setLeadPeriod] = useState<LeadPeriod>("thisWeek");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [insights, setInsights] = useState<AnalyticsInsightsResult | null>(null);

  const { new: newLeads, contacted, qualified, won, lost } = overview.funnel;
  const maxFunnelValue = Math.max(
    1,
    newLeads,
    contacted,
    qualified,
    won,
    lost
  );

  async function handleAnalyze() {
    if (isAnalyzing) {
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch("/api/analytics/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question:
            "Resume el funnel actual, señala patrones medidos y recomienda próximos pasos basados en los datos disponibles.",
          language: "es",
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.ok || !result.insights) {
        throw new Error(result.error || "ANALYTICS_INSIGHTS_FAILED");
      }

      setInsights(result.insights as AnalyticsInsightsResult);
    } catch {
      setAnalysisError("No se pudo generar el análisis. Inténtalo de nuevo.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  const conversionToWon =
    overview.leadActivity.total > 0
      ? Math.round((won / overview.leadActivity.total) * 1000) / 10
      : null;

  const contactRate =
    newLeads > 0 ? Math.round((contacted / newLeads) * 1000) / 10 : null;
  const qualificationRate =
    contacted > 0 ? Math.round((qualified / contacted) * 1000) / 10 : null;
  const winRate =
    qualified > 0 ? Math.round((won / qualified) * 1000) / 10 : null;

  return (
    <div className="space-y-7">
      {/* Header */}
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

      {/* Métricas clave */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={Users}
          label="Leads en el workspace"
          value={formatNumber(overview.leadActivity.total)}
          subtitle="Total registrado"
          accentColor="border-sky-400/70"
          trend={{ label: "vs período", value: null, positive: true }}
        />
        <MetricCard
          icon={Activity}
          label="Nuevos leads"
          value={formatNumber(
            overview.leadActivity[leadPeriod]
          )}
          subtitle="Según fecha de creación"
          accentColor="border-cyan-400/70"
          trend={{
            label: "Contact rate",
            value: contactRate,
            positive: contactRate !== null && contactRate > 30,
          }}
        />
        <MetricCard
          icon={Target}
          label="Conversión a ganado"
          value={formatPercent(conversionToWon)}
          subtitle="Ganados / leads totales"
          accentColor="border-lime-400/70"
          trend={{
            label: "Win rate",
            value: winRate,
            positive: winRate !== null && winRate > 20,
          }}
        />
        <MetricCard
          icon={Megaphone}
          label="Campañas"
          value={formatNumber(overview.campaigns.total)}
          subtitle={`${overview.campaigns.byStatus.active} activas`}
          accentColor="border-emerald-400/70"
          trend={{ label: "vs período", value: null, positive: true }}
        />
      </section>

      {/* Funnel y campañas */}
      <section className="grid gap-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <section className="min-w-0 border-t border-white/10 pt-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                Leads
              </p>
              <h2 className="mt-1 text-lg font-semibold text-white">
                Funnel por estado
              </h2>
            </div>
            <p className="text-xs tabular-nums text-white/40">
              {formatNumber(overview.leadActivity.total)} total
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {funnelStages.map((stage) => (
              <FunnelBar
                key={stage.key}
                stage={stage}
                count={overview.funnel[stage.key]}
                maxValue={maxFunnelValue}
                total={overview.leadActivity.total}
              />
            ))}

            <div className="mt-4 p-3 rounded-xl border border-white/10 bg-white/[0.02]">
              <p className="text-[10px] uppercase tracking-[0.1em] text-white/35">
                Tasas de conversión entre etapas
              </p>
              <div className="mt-2 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-white/50">Contact rate</span>
                  <span className="text-white/70">
                    {formatPercent(contactRate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Calificación</span>
                  <span className="text-white/70">
                    {formatPercent(qualificationRate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Cierre (win rate)</span>
                  <span className="text-white/70">
                    {formatPercent(winRate)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="min-w-0 border-t border-white/10 pt-5">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
              Campañas
            </p>
            <h2 className="mt-1 text-lg font-semibold text-white">
              Estado operativo
            </h2>
          </div>
          <div className="mt-5 divide-y divide-white/[0.06]">
            {campaignStates.map((state) => (
              <div
                key={state.key}
                className="flex min-h-11 items-center justify-between gap-4 py-2"
              >
                <div className="flex items-center gap-3">
                  <state.icon size={14} strokeWidth={1.5} />
                  <span className="text-sm text-white/60">
                    {state.label}
                  </span>
                </div>
                <span className={`text-sm font-semibold tabular-nums ${state.color}`}>
                  {overview.campaigns.byStatus[state.key]}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 p-3 rounded-xl border border-white/10 bg-white/[0.02]">
            <p className="text-[10px] uppercase tracking-[0.1em] text-white/35">
              Resumen operativo
            </p>
            <p className="mt-1 text-xs text-white/65 leading-snug">
              {overview.campaigns.total} campañas registradas en el workspace.
              Las campañas activas son las que pueden estar enviando mensajes actualmente.
            </p>
          </div>
        </section>
      </section>

      {/* Insights con IA */}
      <section className="border-t border-white/10 pt-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
              Interpretación
            </p>
            <h2 className="mt-1 text-lg font-semibold text-white">
              Insights con IA
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-white/45">
              El análisis usa conteos agregados del workspace y enlaza cada hallazgo con métricas disponibles.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={isAnalyzing}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#6000CF]/35 bg-[#6000CF]/10 px-3 text-xs font-medium text-white/85 transition hover:bg-[#6000CF]/20 disabled:cursor-wait disabled:opacity-50"
          >
            <Sparkles size={14} />
            {isAnalyzing ? "Analizando..." : "Analizar con IA"}
          </button>
        </div>

        {!overview.engagementTrackingAvailable && (
          <p className="mt-3 text-xs text-amber-200/70">
            Aperturas, clics, respuestas e ingresos por campaña aún no tienen tracking y no se incluyen.
          </p>
        )}

        {analysisError ? (
          <p role="alert" className="mt-3 text-sm text-red-300">
            {analysisError}
          </p>
        ) : null}

        {insights ? (
          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <div className="min-w-0">
              <h3 className="text-sm font-medium text-white">Resumen</h3>
              <p className="mt-2 text-sm leading-6 text-white/65">
                {insights.summary}
              </p>
              <div className="mt-4 space-y-3">
                {insights.findings.map((finding, index) => (
                  <article
                    key={`${finding.title}-${index}`}
                    className="border-l border-sky-400/50 pl-3"
                  >
                    <h4 className="text-xs font-semibold text-white/80">
                      {finding.title}
                    </h4>
                    <p className="mt-1 text-xs leading-5 text-white/55">
                      {finding.detail}
                    </p>
                    <p className="mt-1 text-[10px] text-sky-200/50">
                      Basado en:{" "}
                      {finding.evidence_keys.map((key) => metricLabels[key] || key).join(", ")}
                    </p>
                  </article>
                ))}
              </div>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-medium text-white">
                Recomendaciones
              </h3>
              <div className="mt-3 space-y-3">
                {insights.recommendations.length > 0 ? (
                  insights.recommendations.map((recommendation, index) => (
                    <article
                      key={`${recommendation.title}-${index}`}
                      className="border-l border-emerald-400/50 pl-3"
                    >
                      <h4 className="text-xs font-semibold text-white/80">
                        {recommendation.title}
                      </h4>
                      <p className="mt-1 text-xs leading-5 text-white/55">
                        {recommendation.detail}
                      </p>
                      <p className="mt-1 text-[10px] text-emerald-200/50">
                        Basado en:{" "}
                        {recommendation.evidence_keys.map((key) => metricLabels[key] || key).join(", ")}
                      </p>
                    </article>
                  ))
                ) : (
                  <p className="text-xs text-white/45">
                    No hay recomendaciones respaldadas por las métricas actuales.
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* Estado de datos */}
      <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
          Complejidad de datos
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/20 text-emerald-300" />
            <span className="text-white/60">Leads: {overview.leadActivity.total > 0 ? "Disponible" : "Sin datos"}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/20 text-emerald-300" />
            <span className="text-white/60">Campañas: {overview.campaigns.total > 0 ? "Disponible" : "Sin datos"}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500/20 text-amber-300" />
            <span className="text-white/60">Engagement: {overview.engagementTrackingAvailable ? "Disponible" : "Sin tracking"}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
