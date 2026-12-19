import type { TemporalMetrics } from "../types/stadistics-overview.types";
import {
  StatisticsNotCalculable,
  StatisticsUnavailable,
  type StatisticsDataState,
} from "./StadisticsStates";

const metricDefinitions: ReadonlyArray<{
  key: keyof TemporalMetrics;
  label: string;
}> = [
  { key: "leadsCreated", label: "Leads creados" },
  { key: "generationRuns", label: "Ejecuciones de generación" },
  { key: "leadsGenerated", label: "Leads generados" },
  { key: "campaignsCreated", label: "Campañas creadas" },
];

interface MetricCardProps {
  label: string;
  value: number | null;
  periodContext: string;
  state: StatisticsDataState;
}

export function MetricCard({
  label,
  value,
  periodContext,
  state,
}: MetricCardProps) {
  return (
    <article
      className="flex min-h-32 min-w-0 flex-col rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-5"
      aria-busy={state === "loading"}
    >
      <h3 className="min-h-10 text-sm leading-5 text-white/55">{label}</h3>
      <div className="mt-2 min-h-9">
        {state === "loading" ? (
          <div
            aria-hidden="true"
            className="h-8 w-20 animate-pulse rounded bg-white/[0.08]"
          />
        ) : state === "unavailable" ? (
          <StatisticsUnavailable />
        ) : state === "not-calculable" ? (
          <StatisticsNotCalculable />
        ) : state === "partial" && value === null ? (
          <p className="text-xs leading-5 text-white/40">
            Sin valor disponible en esta previsualización.
          </p>
        ) : value === null ? (
          <StatisticsNotCalculable />
        ) : (
          <p className="text-2xl font-semibold tabular-nums text-white">
            {value.toLocaleString("es-ES")}
          </p>
        )}
      </div>
      <p className="mt-auto pt-2 text-[11px] text-white/35">Periodo: {periodContext}</p>
    </article>
  );
}

interface StadisticsTemporalMetricsProps {
  metrics: TemporalMetrics | null;
  state: StatisticsDataState;
  periodContext: string;
}

export default function StadisticsTemporalMetrics({
  metrics,
  state,
  periodContext,
}: StadisticsTemporalMetricsProps) {
  return (
    <section aria-labelledby="stadistics-temporal-heading">
      <div className="mb-3">
        <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">Actividad del workspace</p>
        <h2 id="stadistics-temporal-heading" className="mt-1 text-lg font-semibold text-white">
          Métricas temporales
        </h2>
      </div>
      <div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
        aria-busy={state === "loading"}
      >
        {metricDefinitions.map((metric) => (
          <MetricCard
            key={metric.key}
            label={metric.label}
            value={metrics ? metrics[metric.key] : null}
            periodContext={periodContext}
            state={state}
          />
        ))}
      </div>
    </section>
  );
}