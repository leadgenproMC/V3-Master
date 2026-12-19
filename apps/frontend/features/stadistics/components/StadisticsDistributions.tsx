import type {
  DistributionBucket,
  SnapshotDistribution,
  SnapshotDistributions,
  StadisticsCampaignChannel,
  StadisticsCampaignStatus,
  StadisticsLeadQualification,
  StadisticsLeadStatus,
} from "../types/stadistics-overview.types";
import {
  StatisticsNotCalculable,
  StatisticsUnavailable,
  type StatisticsDataState,
} from "./StadisticsStates";

const leadStatusLabels: Record<StadisticsLeadStatus, string> = {
  new: "Nuevo",
  contacted: "Contactado",
  qualified: "Cualificado",
  won: "Ganado",
  lost: "Perdido",
};

const leadQualificationLabels: Record<StadisticsLeadQualification, string> = {
  pending: "Pendiente",
  "Alta oportunidad": "Alta oportunidad",
  Oportunidad: "Oportunidad",
  "Por revisar": "Por revisar",
  Baja: "Baja",
};

const campaignStatusLabels: Record<StadisticsCampaignStatus, string> = {
  draft: "Borrador",
  active: "Activa",
  completed: "Completada",
  scheduled: "Programada",
  paused: "Pausada",
};

const campaignChannelLabels: Record<StadisticsCampaignChannel, string> = {
  email: "Email",
  whatsapp: "WhatsApp",
  social: "Social",
  multi: "Multicanal",
};

interface DistributionListProps<Known extends string> {
  distribution: SnapshotDistribution<Known>;
  labels: Record<Known, string>;
}

export function DistributionList<Known extends string>({
  distribution,
  labels,
}: DistributionListProps<Known>) {
  if (distribution.buckets.length === 0) {
    return <p className="py-3 text-sm text-white/40">No hay categorías en los datos recibidos.</p>;
  }

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 border-b border-white/6 pb-2 text-[10px] uppercase tracking-[0.12em] text-white/35">
        <span>Categoría</span>
        <span>Count</span>
      </div>
      <ul className="divide-y divide-white/5">
        {distribution.buckets.map((bucket, index) => (
          <DistributionRow
            key={`${getDistributionLabel(bucket, labels)}-${index}`}
            bucket={bucket}
            labels={labels}
          />
        ))}
      </ul>
    </div>
  );
}

interface DistributionRowProps<Known extends string> {
  bucket: DistributionBucket<Known>;
  labels: Record<Known, string>;
}

function getDistributionLabel<Known extends string>(
  bucket: DistributionBucket<Known>,
  labels: Record<Known, string>,
): string {
  if (bucket.key.kind === "known") {
    return labels[bucket.key.value];
  }

  if (bucket.key.kind === "unexpected") {
    return `No catalogado: ${bucket.key.value}`;
  }

  return "Sin valor";
}

function DistributionRow<Known extends string>({
  bucket,
  labels,
}: DistributionRowProps<Known>) {
  return (
    <li className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-2 text-sm">
      <span className="min-w-0 wrap-break-word text-white/65">
        {getDistributionLabel(bucket, labels)}
      </span>
      <span className="tabular-nums text-white/80">
        {bucket.count.toLocaleString("es-ES")}
      </span>
    </li>
  );
}

interface DistributionSectionProps<Known extends string> {
  title: string;
  distribution: SnapshotDistribution<Known> | null;
  labels: Record<Known, string>;
  state: StatisticsDataState;
}

function DistributionSection<Known extends string>({
  title,
  distribution,
  labels,
  state,
}: DistributionSectionProps<Known>) {
  return (
    <section
      className="min-w-0 border-t border-white/10 pt-4"
      aria-busy={state === "loading"}
    >
      <h3 className="mb-3 text-sm font-semibold text-white/80">{title}</h3>
      {state === "loading" ? (
        <div className="space-y-3 py-1" aria-hidden="true">
          <div className="h-3 w-2/5 animate-pulse rounded bg-white/[0.07]" />
          <div className="h-8 animate-pulse rounded bg-white/5" />
          <div className="h-8 animate-pulse rounded bg-white/5" />
          <div className="h-8 animate-pulse rounded bg-white/5" />
        </div>
      ) : state === "unavailable" ? (
        <StatisticsUnavailable />
      ) : state === "not-calculable" ? (
        <StatisticsNotCalculable />
      ) : distribution ? (
        <DistributionList distribution={distribution} labels={labels} />
      ) : state === "partial" ? (
        <p className="text-sm text-white/40">Sin valores disponibles en esta previsualización local.</p>
      ) : (
        <StatisticsNotCalculable />
      )}
    </section>
  );
}

interface StadisticsDistributionsProps {
  distributions: SnapshotDistributions | null;
  state: StatisticsDataState;
}

export default function StadisticsDistributions({
  distributions,
  state,
}: StadisticsDistributionsProps) {
  return (
    <section aria-labelledby="stadistics-distributions-heading">
      <div className="mb-3">
        <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">Estado actual</p>
        <h2 id="stadistics-distributions-heading" className="mt-1 text-lg font-semibold text-white">
          Distribuciones
        </h2>
      </div>
      <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
        <DistributionSection
          title="Leads por estado"
          distribution={distributions?.leadsByStatus ?? null}
          labels={leadStatusLabels}
          state={state}
        />
        <DistributionSection
          title="Leads por calificación"
          distribution={distributions?.leadsByQualification ?? null}
          labels={leadQualificationLabels}
          state={state}
        />
        <DistributionSection
          title="Campañas por estado"
          distribution={distributions?.campaignsByStatus ?? null}
          labels={campaignStatusLabels}
          state={state}
        />
        <DistributionSection
          title="Campañas por canal"
          distribution={distributions?.campaignsByChannel ?? null}
          labels={campaignChannelLabels}
          state={state}
        />
      </div>
    </section>
  );
}