
"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  CalendarDays,
  LoaderCircle,
  MapPinned,
  Megaphone,
  Sparkles,
  WalletCards,
} from "lucide-react";
import {
  dashboardStrategyAcceptanceResponseSchema,
  dashboardStrategyResponseSchema,
  type DashboardStrategyResult,
} from "../contracts/dashboard-strategy.contract";
import type { DashboardSummary } from "../types/dashboard-summary.types";

interface DashboardClientProps {
  workspaceId: string;
  locale: string;
  summary: DashboardSummary;
  billing?: {
    plan: string;
    features: string[];
    credits: number;
  };
}

export default function DashboardClient({
  workspaceId,
  locale,
  summary,
  billing,
}: DashboardClientProps) {
  const [strategy, setStrategy] = useState<DashboardStrategyResult | null>(null);
  const [strategyLoading, setStrategyLoading] = useState(false);
  const [strategyError, setStrategyError] = useState(false);
  const [strategyAccessError, setStrategyAccessError] = useState(false);
  const [acceptingRecommendationId, setAcceptingRecommendationId] = useState<string | null>(null);
  const [acceptanceError, setAcceptanceError] = useState(false);

  const isEnglish = locale.toLowerCase().startsWith("en");

  const copy = isEnglish
    ? {
        title: "Workspace overview",
        subtitle: "Activity, research, and upcoming commitments.",
        leads: "Registered leads",
        today: "today",
        thisWeek: "this week",
        campaigns: "Campaigns",
        activeCampaigns: "active",
        credits: "Workspace credits",
        markets: "Recent market research",
        marketsPremium: "Available on Premium",
        latestResearches: "Latest research shown",
        commitments: "Upcoming commitments",
        nextSevenDays: "In the next seven days",
        agenda: "Agenda",
        nextCommitments: "Upcoming commitments",
        openCalendar: "Open Calendar",
        noCommitments: "No visible commitments in the next seven days.",
        plannedAction: "Planned action",
        openMarkets: "Open Markets",
        recentResearchesTitle: "Recent research",
        noResearches: "There are no research requests in this workspace yet.",
        latestShown: "Showing the latest research requests.",
        strategicAi: "Strategic AI",
        priorities: "Workspace priorities",
        grounded: "Guidance based only on available indicators.",
        analyzing: "Analyzing indicators…",
        updateGuidance: "Refresh guidance",
        generateGuidance: "Generate guidance",
        strategyError: "Could not generate strategic guidance. Try again.",
        insufficient: "Available data is not sufficient for reliable priorities.",
        strategyPlanRequired: "Strategic AI guidance is not included in this workspace plan.",
        nextStep: "Next step:",
        evidence: "Evidence:",
        unavailable: "This section could not be loaded.",
        updated: "Updated",
        acceptRecommendation: "Add to Calendar",
        recommendationAccepted: "Recorded in Calendar",
        acceptanceError: "Could not record this recommendation in Calendar. Try again.",
      }
    : {
        title: "Resumen del workspace",
        subtitle: "Actividad, investigaciones y próximos compromisos.",
        leads: "Leads registrados",
        today: "hoy",
        thisWeek: "esta semana",
        campaigns: "Campañas",
        activeCampaigns: "activas",
        credits: "Créditos del workspace",
        markets: "Mercados recientes",
        marketsPremium: "Disponible en Premium",
        latestResearches: "Últimas investigaciones mostradas",
        commitments: "Próximos compromisos",
        nextSevenDays: "En los próximos siete días",
        agenda: "Agenda",
        nextCommitments: "Próximos compromisos",
        openCalendar: "Abrir Calendar",
        noCommitments: "No hay compromisos visibles para los próximos siete días.",
        plannedAction: "Acción planificada",
        openMarkets: "Abrir Mercados",
        recentResearchesTitle: "Investigaciones recientes",
        noResearches: "Todavía no hay investigaciones en este workspace.",
        latestShown: "Mostrando las investigaciones más recientes.",
        strategicAi: "IA estratégica",
        priorities: "Prioridades para el workspace",
        grounded: "Orientación basada únicamente en los indicadores disponibles.",
        analyzing: "Analizando indicadores…",
        updateGuidance: "Actualizar orientación",
        generateGuidance: "Generar orientación",
        strategyError: "No se pudo generar la orientación estratégica. Puedes intentarlo de nuevo.",
        insufficient: "Los datos disponibles no bastan para proponer prioridades fiables.",
        strategyPlanRequired: "La orientación estratégica con IA no está incluida en el plan de este workspace.",
        nextStep: "Siguiente paso:",
        evidence: "Evidencia:",
        unavailable: "No se pudo cargar esta sección.",
        updated: "Actualizado",
        acceptRecommendation: "Añadir a Calendar",
        recommendationAccepted: "Registrada en Calendar",
        acceptanceError: "No se pudo registrar la recomendación en Calendar. Inténtalo de nuevo.",
      };

  const numberFormat = new Intl.NumberFormat(locale);
  const dateFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const workspaceBase = `/${locale}/workspace/${workspaceId}`;

  const planLabels: Record<string, { es: string; en: string }> = {
    free: { es: "Gratis", en: "Free" },
    pro: { es: "Pro", en: "Pro" },
    premium: { es: "Premium", en: "Premium" },
  };

  const planName = billing?.plan
    ? isEnglish
      ? planLabels[billing.plan as keyof typeof planLabels]?.en
      : planLabels[billing.plan as keyof typeof planLabels]?.es
    : "";

  async function generateStrategy() {
    if (strategyLoading) return;

    setStrategyLoading(true);
    setStrategyError(false);
    setStrategyAccessError(false);

    try {
      const response = await fetch("/api/dashboard/strategy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          language: isEnglish ? "en" : "es",
        }),
      });

      if (response.status === 403) {
        setStrategyAccessError(true);
        return;
      }

      const payload: unknown = await response.json();
      const parsed = dashboardStrategyResponseSchema.safeParse(payload);

      if (!response.ok || !parsed.success) {
        throw new Error("DASHBOARD_STRATEGY_FAILED");
      }

      setStrategy(parsed.data.strategy);
    } catch {
      setStrategyError(true);
    } finally {
      setStrategyLoading(false);
    }
  }

  async function acceptRecommendation(recommendationId: string) {
    if (acceptingRecommendationId) return;

    setAcceptingRecommendationId(recommendationId);
    setAcceptanceError(false);

    try {
      const response = await fetch("/api/dashboard/strategy/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, recommendationId }),
      });

      const payload: unknown = await response.json();
      const parsed = dashboardStrategyAcceptanceResponseSchema.safeParse(payload);

      if (!response.ok || !parsed.success) {
        throw new Error("DASHBOARD_STRATEGY_ACCEPTANCE_FAILED");
      }

      setStrategy((current) =>
        current
          ? {
              ...current,
              priorities: current.priorities.map((priority) =>
                priority.recommendation_id === recommendationId
                  ? { ...priority, accepted_at: parsed.data.acceptedAt }
                  : priority
              ),
            }
          : current
      );
    } catch {
      setAcceptanceError(true);
    } finally {
      setAcceptingRecommendationId(null);
    }
  }

  return (
    <div className="space-y-7 text-white">
      <header className="border-b border-white/10 pb-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
              Dashboard
            </p>
            <h1 className="mt-1 text-2xl font-semibold">{copy.title}</h1>
            <p className="mt-2 text-sm text-white/50">{copy.subtitle}</p>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2">
            <div className="flex items-center gap-2">
              <WalletCards size={14} className="text-zinc-400" />
              <span className="text-xs font-medium text-zinc-300 uppercase tracking-[0.1em]">
                {planName || "—"}
              </span>
            </div>

            <div className="flex items-center gap-2 px-2 py-1 rounded bg-white/[0.05]">
              <span className="text-xs font-medium text-[#6000FC]">
                {billing?.credits ??
                  (summary.credits.status === "available"
                    ? summary.credits.data
                    : "—")}
              </span>
              <span className="text-[10px] text-white/40">
                {copy.credits.toLowerCase()}
              </span>
            </div>
          </div>
        </div>
      </header>

      <section
        className="grid gap-6 sm:grid-cols-2 xl:grid-cols-5"
        aria-label={copy.title}
      >
        <article className="border-l-2 border-sky-400/70 py-2 pl-4">
          <div className="flex items-center gap-2 text-xs text-white/45">
            <Activity size={14} /> {copy.leads}
          </div>

          {summary.leads.status === "available" ? (
            <>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {numberFormat.format(summary.leads.data.total)}
              </p>
              <p className="mt-1 text-xs text-white/40">
                {numberFormat.format(summary.leads.data.today)} {copy.today} ·{" "}
                {numberFormat.format(summary.leads.data.thisWeek)} {copy.thisWeek}
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-amber-200/75">{copy.unavailable}</p>
          )}
        </article>

        <article className="border-l-2 border-emerald-400/70 py-2 pl-4">
          <div className="flex items-center gap-2 text-xs text-white/45">
            <Megaphone size={14} /> {copy.campaigns}
          </div>

          {summary.campaigns.status === "available" ? (
            <>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {numberFormat.format(summary.campaigns.data.total)}
              </p>
              <p className="mt-1 text-xs text-white/40">
                {numberFormat.format(summary.campaigns.data.byStatus.active)}{" "}
                {copy.activeCampaigns}
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-amber-200/75">{copy.unavailable}</p>
          )}
        </article>

        <article className="border-l-2 border-amber-300/70 py-2 pl-4">
          <div className="flex items-center gap-2 text-xs text-white/45">
            <MapPinned size={14} /> {copy.markets}
          </div>

          {summary.markets.status === "available" ? (
            <>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {numberFormat.format(summary.markets.data.recentResearches.length)}
              </p>
              <p className="mt-1 text-xs text-white/40">
                {copy.latestResearches}
              </p>
            </>
          ) : summary.markets.status === "restricted" ? (
            <p className="mt-5 text-sm text-white/45">{copy.marketsPremium}</p>
          ) : (
            <p className="mt-3 text-sm text-amber-200/75">{copy.unavailable}</p>
          )}
        </article>

        <article className="border-l-2 border-emerald-400/70 py-2 pl-4">
          <div className="flex items-center gap-2 text-xs text-white/45">
            <CalendarDays size={14} /> {copy.commitments}
          </div>

          {summary.agenda.status === "available" ? (
            <>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {numberFormat.format(summary.agenda.data.entries.length)}
              </p>
              <p className="mt-1 text-xs text-white/40">
                {copy.nextSevenDays}
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-amber-200/75">{copy.unavailable}</p>
          )}
        </article>
      </section>

      <section className="grid gap-8 xl:grid-cols-2">
        <section className="min-w-0 border-t border-white/10 pt-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                {copy.agenda}
              </p>
              <h2 className="mt-1 text-lg font-semibold">
                {copy.nextCommitments}
              </h2>
            </div>

            <Link
              href={`${workspaceBase}/calendar`}
              className="text-xs text-white/55 transition hover:text-white"
            >
              {copy.openCalendar}
            </Link>
          </div>

          {summary.agenda.status === "unavailable" ? (
            <p className="mt-3 text-sm text-amber-200/75">
              {copy.unavailable}
            </p>
          ) : summary.agenda.data.entries.length === 0 ? (
            <p className="mt-5 text-sm text-white/45">
              {copy.noCommitments}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {summary.agenda.data.entries.slice(0, 5).map((entry) => {
                const entryDate = entry.agendaAt;

                return (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm text-white/85">
                        {entry.title}
                      </p>
                      <p className="mt-1 text-xs text-white/40">
                        {copy.plannedAction}
                      </p>
                    </div>

                    {entryDate && (
                      <time
                        dateTime={entryDate}
                        className="shrink-0 text-xs text-white/50"
                      >
                        {dateFormat.format(new Date(entryDate))}
                      </time>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="min-w-0 border-t border-white/10 pt-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                {copy.markets}
              </p>
              <h2 className="mt-1 text-lg font-semibold">
                {copy.recentResearchesTitle}
              </h2>
            </div>

            <Link
              href={`${workspaceBase}/markets`}
              className="text-xs text-white/55 transition hover:text-white"
            >
              {copy.openMarkets}
            </Link>
          </div>

          {summary.markets.status === "restricted" ? (
            <p className="mt-5 text-sm text-white/45">
              {copy.marketsPremium}
            </p>
          ) : summary.markets.status === "unavailable" ? (
            <p className="mt-3 text-sm text-amber-200/75">
              {copy.unavailable}
            </p>
          ) : summary.markets.data.recentResearches.length === 0 ? (
            <p className="mt-5 text-sm text-white/45">
              {copy.noResearches}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {summary.markets.data.recentResearches.map((research) => (
                <li
                  key={research.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div>
                    <p className="text-sm text-white/85">
                      {objectiveLabel(research.objective, isEnglish)}
                    </p>
                    <time
                      dateTime={research.created_at}
                      className="mt-1 block text-xs text-white/40"
                    >
                      {dateFormat.format(new Date(research.created_at))}
                    </time>
                  </div>

                  <span className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-white/60">
                    {researchStatusLabel(research.status, isEnglish)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {summary.markets.status === "available" &&
            summary.markets.data.hasMoreResearches && (
              <p className="mt-2 text-xs text-white/40">
                {copy.latestShown}
              </p>
            )}
        </section>
      </section>

      <section
        className="border-t border-white/10 pt-5"
        aria-labelledby="dashboard-strategy-title"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-violet-300/70">
              <Sparkles size={13} /> {copy.strategicAi}
            </p>
            <h2
              id="dashboard-strategy-title"
              className="mt-1 text-lg font-semibold"
            >
              {copy.priorities}
            </h2>
            <p className="mt-1 text-xs text-white/40">{copy.grounded}</p>
          </div>

          <button
            type="button"
            onClick={generateStrategy}
            disabled={strategyLoading || acceptingRecommendationId !== null}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-4 text-sm text-white/80 transition hover:border-violet-300/40 hover:text-white disabled:cursor-wait disabled:opacity-60"
          >
            {strategyLoading && (
              <LoaderCircle size={15} className="animate-spin" />
            )}
            {strategyLoading
              ? copy.analyzing
              : strategy
                ? copy.updateGuidance
                : copy.generateGuidance}
          </button>
        </div>

        {strategyError && (
          <p role="alert" className="mt-4 text-sm text-amber-200/80">
            {copy.strategyError}
          </p>
        )}

        {strategyAccessError && (
          <p role="alert" className="mt-4 text-sm text-amber-200/80">
            {copy.strategyPlanRequired}
          </p>
        )}

        {acceptanceError && (
          <p role="alert" className="mt-4 text-sm text-amber-200/80">
            {copy.acceptanceError}
          </p>
        )}

        {strategy && (
          <div className="mt-5 space-y-4">
            <div>
              <p className="max-w-4xl text-sm leading-6 text-white/75">
                {strategy.summary}
              </p>

              {strategy.summary_evidence_keys.length > 0 && (
                <p className="mt-2 text-[10px] text-white/35">
                  {copy.evidence}{" "}
                  {strategy.summary_evidence_keys
                    .map((key) =>
                      evidenceText(key, isEnglish, summary, numberFormat)
                    )
                    .join(", ")}
                </p>
              )}
            </div>

            {strategy.priorities.length > 0 ? (
              <ol className="grid gap-3 lg:grid-cols-2">
                {strategy.priorities.map((priority, index) => (
                  <li
                    key={`${priority.title}-${index}`}
                    className="border-l-2 border-violet-300/50 py-2 pl-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-medium text-white/90">
                        {priority.title}
                      </h3>
                      <span className="shrink-0 text-[10px] uppercase tracking-wide text-violet-200/60">
                        {horizonLabel(priority.horizon, isEnglish)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm leading-5 text-white/60">
                      {priority.rationale}
                    </p>

                    <p className="mt-2 text-sm text-white/80">
                      <span className="text-white/40">{copy.nextStep}</span>{" "}
                      {priority.next_action}
                    </p>

                    <p className="mt-2 text-[10px] text-white/35">
                      {copy.evidence}{" "}
                      {priority.evidence_keys
                        .map((key) =>
                          evidenceText(key, isEnglish, summary, numberFormat)
                        )
                        .join(", ")}
                    </p>

                    <div className="mt-3">
                      {priority.accepted_at ? (
                        <p className="text-xs text-emerald-200/70">
                          {copy.recommendationAccepted} ·{" "}
                          {dateFormat.format(new Date(priority.accepted_at))}
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            acceptRecommendation(priority.recommendation_id)
                          }
                          disabled={
                            strategyLoading ||
                            acceptingRecommendationId !== null
                          }
                          className="min-h-9 rounded-md border border-white/10 px-3 text-xs text-white/65 transition hover:border-violet-300/35 hover:text-white disabled:cursor-wait disabled:opacity-50"
                        >
                          {acceptingRecommendationId ===
                          priority.recommendation_id ? (
                            <LoaderCircle
                              size={13}
                              className="inline animate-spin"
                            />
                          ) : (
                            copy.acceptRecommendation
                          )}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-white/45">{copy.insufficient}</p>
            )}
          </div>
        )}
      </section>

      <p className="text-right text-[11px] text-white/35">
        {copy.updated} {dateFormat.format(new Date(summary.generatedAt))}
      </p>
    </div>
  );

  function objectiveLabel(o: string, ie: boolean): string {
    switch (o) {
      case "competitive-landscape":
        return ie ? "Competitive landscape" : "Panorama competitivo";
      case "market-opportunities":
        return ie ? "Market opportunities" : "Oportunidades de mercado";
      case "market-trends":
        return ie ? "Market trends" : "Tendencias de mercado";
      default:
        return o;
    }
  }

  function researchStatusLabel(s: string, ie: boolean): string {
    switch (s) {
      case "queued":
        return ie ? "Queued" : "En cola";
      case "running":
        return ie ? "Running" : "En curso";
      case "partial":
        return ie ? "Partial" : "Parcial";
      case "completed":
        return ie ? "Completed" : "Completada";
      case "failed":
        return ie ? "Failed" : "Fallida";
      case "cancelled":
        return ie ? "Cancelled" : "Cancelada";
      default:
        return s;
    }
  }

  function horizonLabel(
    h: "now" | "this_week" | "monitor",
    ie: boolean
  ): string {
    switch (h) {
      case "now":
        return ie ? "Immediate priority" : "Prioridad inmediata";
      case "this_week":
        return ie ? "This week" : "Esta semana";
      case "monitor":
        return ie ? "Monitor" : "Seguimiento";
    }
  }

  function evidenceLabel(k: string, ie: boolean): string {
    const labels: Record<string, { es: string; en: string }> = {
      leads_total: { es: "leads totales", en: "total leads" },
      leads_today: { es: "leads de hoy", en: "leads today" },
      leads_this_week: { es: "leads de esta semana", en: "leads this week" },
      leads_this_month: { es: "leads del mes", en: "leads this month" },
      leads_new: { es: "leads nuevos", en: "new leads" },
      leads_contacted: { es: "leads contactados", en: "contacted leads" },
      leads_qualified: { es: "leads cualificados", en: "qualified leads" },
      leads_won: { es: "leads ganados", en: "won leads" },
      leads_lost: { es: "leads perdidos", en: "lost leads" },
      campaigns_total: { es: "campañas totales", en: "total campaigns" },
      campaigns_active: { es: "campañas activas", en: "active campaigns" },
      campaigns_scheduled: { es: "campañas programadas", en: "scheduled campaigns" },
      campaigns_paused: { es: "campañas pausadas", en: "paused campaigns" },
      campaigns_draft: { es: "campañas en borrador", en: "draft campaigns" },
      campaigns_completed: { es: "campañas completadas", en: "completed campaigns" },
      workspace_credits_available: {
        es: "créditos disponibles del workspace",
        en: "available workspace credits",
      },
      markets_recent_researches_shown: {
        es: "investigaciones recientes mostradas",
        en: "recent research requests shown",
      },
      markets_recent_queue_count: {
        es: "investigaciones recientes en cola",
        en: "recent research requests queued",
      },
      markets_recent_running_count: {
        es: "investigaciones recientes en curso",
        en: "recent research requests running",
      },
      markets_recent_partial_count: {
        es: "investigaciones recientes parciales",
        en: "recent research requests partial",
      },
      markets_recent_completed_count: {
        es: "investigaciones recientes completadas",
        en: "recent research requests completed",
      },
      markets_recent_failed_count: {
        es: "investigaciones recientes fallidas",
        en: "recent research requests failed",
      },
      markets_recent_cancelled_count: {
        es: "investigaciones recientes canceladas",
        en: "recent research requests cancelled",
      },
      calendar_upcoming_entries: {
        es: "compromisos próximos",
        en: "upcoming commitments",
      },
    };

    const label = labels[k];
    return label ? (ie ? label.en : label.es) : k;
  }

  function evidenceText(
    k: string,
    ie: boolean,
    s: DashboardSummary,
    nf: Intl.NumberFormat
  ): string {
    const vals: Record<string, number | null> = {
      leads_total: s.leads.status === "available" ? s.leads.data.total : null,
      leads_today: s.leads.status === "available" ? s.leads.data.today : null,
      leads_this_week: s.leads.status === "available" ? s.leads.data.thisWeek : null,
      leads_this_month: s.leads.status === "available" ? s.leads.data.thisMonth : null,
      leads_new: s.leads.status === "available" ? s.leads.data.byStatus.new : null,
      leads_contacted: s.leads.status === "available" ? s.leads.data.byStatus.contacted : null,
      leads_qualified: s.leads.status === "available" ? s.leads.data.byStatus.qualified : null,
      leads_won: s.leads.status === "available" ? s.leads.data.byStatus.won : null,
      leads_lost: s.leads.status === "available" ? s.leads.data.byStatus.lost : null,
      campaigns_total: s.campaigns.status === "available" ? s.campaigns.data.total : null,
      campaigns_active: s.campaigns.status === "available" ? s.campaigns.data.byStatus.active : null,
      campaigns_scheduled: s.campaigns.status === "available" ? s.campaigns.data.byStatus.scheduled : null,
      campaigns_paused: s.campaigns.status === "available" ? s.campaigns.data.byStatus.paused : null,
      campaigns_draft: s.campaigns.status === "available" ? s.campaigns.data.byStatus.draft : null,
      campaigns_completed: s.campaigns.status === "available" ? s.campaigns.data.byStatus.completed : null,
      workspace_credits_available: s.credits.status === "available" ? s.credits.data : null,
      markets_recent_researches_shown: s.markets.status === "available" ? s.markets.data.recentResearches.length : null,
      markets_recent_queue_count: s.markets.status === "available" ? s.markets.data.recentResearches.filter((r) => r.status === "queued").length : null,
      markets_recent_running_count: s.markets.status === "available" ? s.markets.data.recentResearches.filter((r) => r.status === "running").length : null,
      markets_recent_partial_count: s.markets.status === "available" ? s.markets.data.recentResearches.filter((r) => r.status === "partial").length : null,
      markets_recent_completed_count: s.markets.status === "available" ? s.markets.data.recentResearches.filter((r) => r.status === "completed").length : null,
      markets_recent_failed_count: s.markets.status === "available" ? s.markets.data.recentResearches.filter((r) => r.status === "failed").length : null,
      markets_recent_cancelled_count: s.markets.status === "available" ? s.markets.data.recentResearches.filter((r) => r.status === "cancelled").length : null,
      calendar_upcoming_entries: s.agenda.status === "available" ? s.agenda.data.entries.length : null,
    };

    const value = vals[k];
    const label = evidenceLabel(k, ie);

    return value === undefined || value === null
      ? label
      : `${label}: ${nf.format(value)}`;
  }
}
