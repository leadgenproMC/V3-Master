"use client";

import Link from "next/link";
import { ArrowLeft, BarChartHorizontal } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  buildReportingPeriodFromCustom,
  buildReportingPeriodFromPreset,
} from "../period/reporting-period.builder";
import StadisticsAnalysis from "./StadisticsAnalysis";
import StadisticsDistributions from "./StadisticsDistributions";
import StadisticsPeriodSelector, {
  type PeriodPreset,
} from "./StadisticsPeriodSelector";
import StadisticsTemporalMetrics from "./StadisticsTemporalMetrics";
import {
  StatisticsEmpty,
  StatisticsError,
  StatisticsLoading,
  type StatisticsDataState,
} from "./StadisticsStates";
import type {
  ReportingPeriod,
  SnapshotDistribution,
} from "../types/stadistics-overview.types";
import type { StadisticsReadModel } from "../types/stadistics-read-model.types";

interface StadisticsPageProps {
  locale: string;
  workspaceId: string;
}

const periodLabels: Record<PeriodPreset, string> = {
  "24h": "24h",
  "7d": "7 días",
  "30d": "30 días",
  custom: "Personalizado",
};

interface OverviewResponse {
  ok: true;
  overview: StadisticsReadModel;
}

interface RetryRequest {
  period: ReportingPeriod;
  custom: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isDistribution(
  value: unknown
): value is SnapshotDistribution<string> {
  if (!isRecord(value) || !Array.isArray(value.buckets)) {
    return false;
  }

  return value.buckets.every((bucket) => {
    if (!isRecord(bucket) || !isCount(bucket.count) || !isRecord(bucket.key)) {
      return false;
    }

    const key = bucket.key;

    return (
      (key.kind === "known" || key.kind === "unexpected") &&
      typeof key.value === "string"
    ) || (key.kind === "missing" && key.value === null);
  });
}

function isStadisticsReadModel(value: unknown): value is StadisticsReadModel {
  if (
    !isRecord(value) ||
    !isRecord(value.period) ||
    typeof value.period.from !== "string" ||
    typeof value.period.to !== "string" ||
    !isRecord(value.temporal) ||
    !isRecord(value.snapshots)
  ) {
    return false;
  }

  const temporal = value.temporal;
  const snapshots = value.snapshots;

  return (
    isCount(temporal.leadsCreated) &&
    isCount(temporal.generationRuns) &&
    isCount(temporal.leadsGenerated) &&
    isCount(temporal.campaignsCreated) &&
    isDistribution(snapshots.leadsByStatus) &&
    isDistribution(snapshots.leadsByQualification) &&
    isDistribution(snapshots.campaignsByStatus) &&
    isDistribution(snapshots.campaignsByChannel)
  );
}

function isOverviewResponse(value: unknown): value is OverviewResponse {
  return (
    isRecord(value) &&
    value.ok === true &&
    isStadisticsReadModel(value.overview)
  );
}

function hasNoPeriodActivity(overview: StadisticsReadModel): boolean {
  const { temporal } = overview;

  return (
    temporal.leadsCreated === 0 &&
    temporal.generationRuns === 0 &&
    temporal.leadsGenerated === 0 &&
    temporal.campaignsCreated === 0
  );
}

function formatCustomPeriod(period: ReportingPeriod): string {
  return `${period.from} - ${period.to} (fin exclusivo)`;
}

export default function StadisticsPage({
  locale,
  workspaceId,
}: StadisticsPageProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodPreset>("30d");
  const [draftPeriod, setDraftPeriod] = useState<ReportingPeriod>({
    from: "",
    to: "",
  });
  const [appliedCustomPeriod, setAppliedCustomPeriod] =
    useState<ReportingPeriod | null>(null);
  const [overview, setOverview] = useState<StadisticsReadModel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const requestSequence = useRef(0);
  const retryRequest = useRef<RetryRequest | null>(null);
  const initialLoadStarted = useRef(false);

  const loadOverview = useCallback(
    async (period: ReportingPeriod, custom = false) => {
      const requestId = requestSequence.current + 1;
      requestSequence.current = requestId;
      retryRequest.current = { period, custom };
      setIsLoading(true);
      setHasError(false);

      try {
        const params = new URLSearchParams({
          from: period.from,
          to: period.to,
        });
        const response = await fetch(`/api/stadistics?${params.toString()}`, {
          cache: "no-store",
        });
        const payload: unknown = await response.json();

        if (!response.ok || !isOverviewResponse(payload)) {
          throw new Error("STADISTICS_OVERVIEW_FAILED");
        }

        if (requestId !== requestSequence.current) {
          return;
        }

        setOverview(payload.overview);
        if (custom) {
          setAppliedCustomPeriod(period);
        }
      } catch {
        if (requestId === requestSequence.current) {
          setHasError(true);
        }
      } finally {
        if (requestId === requestSequence.current) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  const handlePeriodChange = useCallback(
    (period: PeriodPreset) => {
      setSelectedPeriod(period);

      if (period === "custom") {
        return;
      }

      setAppliedCustomPeriod(null);
      const now = new Date().toISOString();
      const reportingPeriod = buildReportingPeriodFromPreset(period, now);
      void loadOverview(reportingPeriod);
    },
    [loadOverview]
  );

  const handleCustomPeriodApply = useCallback(
    (period: ReportingPeriod) => {
      try {
        const reportingPeriod = buildReportingPeriodFromCustom(period);
        void loadOverview(reportingPeriod, true);
      } catch {
        requestSequence.current += 1;
        retryRequest.current = null;
        setIsLoading(false);
        setHasError(true);
      }
    },
    [loadOverview]
  );

  const handleRetry = useCallback(() => {
    const request = retryRequest.current;
    if (request) {
      void loadOverview(request.period, request.custom);
    }
  }, [loadOverview]);

  useEffect(() => {
    if (initialLoadStarted.current) {
      return;
    }

    initialLoadStarted.current = true;
    handlePeriodChange("30d");
  }, [handlePeriodChange]);

  const periodContext =
    selectedPeriod === "custom"
      ? appliedCustomPeriod
        ? formatCustomPeriod(appliedCustomPeriod)
        : overview
          ? formatCustomPeriod(overview.period)
          : "Periodo personalizado sin aplicar"
      : periodLabels[selectedPeriod];
  const dataState: StatisticsDataState = isLoading ? "loading" : "ready";

  return (
    <main className="min-h-full text-white">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <Link
          href={`/${locale}/workspace/${workspaceId}/dashboard`}
          className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
        >
          <ArrowLeft size={15} />
          Volver al dashboard
        </Link>

        <header className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-white/3 p-5 sm:p-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#6000FF]/10">
              <BarChartHorizontal size={20} className="text-[#6000FF]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Stadistics</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Estadísticas de rendimiento</h1>
              <p className="mt-2 max-w-2xl text-sm leading-5 text-white/50">
                Métricas cuantificables del workspace para el periodo seleccionado y su estado actual
              </p>
            </div>
          </div>

          <StadisticsPeriodSelector
            selectedPeriod={selectedPeriod}
            onPeriodChange={handlePeriodChange}
            draftPeriod={draftPeriod}
            onDraftPeriodChange={(period) => {
              setDraftPeriod(period);
              setAppliedCustomPeriod(null);
            }}
            appliedPeriod={appliedCustomPeriod}
            onApplyCustomPeriod={handleCustomPeriodApply}
          />
        </header>

        {hasError ? (
          <StatisticsError onRetry={handleRetry} />
        ) : (
          <>
            {isLoading ? <StatisticsLoading /> : null}
            {overview && !isLoading && hasNoPeriodActivity(overview) ? (
              <StatisticsEmpty scope="period" />
            ) : null}
            <StadisticsTemporalMetrics
              metrics={isLoading ? null : overview?.temporal ?? null}
              state={dataState}
              periodContext={periodContext}
            />
            <StadisticsDistributions
              distributions={isLoading ? null : overview?.snapshots ?? null}
              state={dataState}
            />
            <StadisticsAnalysis
              readModel={isLoading ? null : overview}
            />
          </>
        )}
      </div>
    </main>
  );
}