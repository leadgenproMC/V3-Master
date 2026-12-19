"use client";

import { useState, useCallback, useMemo } from "react";

import type {
  AnalyticsOverview,
  AnalyticsDashboardData,
  FunnelStage,
  FunnelData,
} from "../types/analytics-domain.types";

export interface UseAnalyticsReturn {
  overview: AnalyticsOverview | null;
  funnel: FunnelData | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

const EMPTY_FUNNEL: FunnelData = {
  stages: [],
  total: 0,
  conversionRate: null,
};

export function useAnalytics(
  initialOverview: AnalyticsOverview | null
): UseAnalyticsReturn {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(
    initialOverview
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const funnel = useMemo<FunnelData>(() => {
    if (!overview) {
      return EMPTY_FUNNEL;
    }

    const { new: newLeads, contacted, qualified, won, lost } = overview.funnel;
    const total = overview.leadActivity.total;

    const stages: FunnelStage[] = [
      {
        key: "new",
        label: "Nuevos",
        count: newLeads,
        percentage: total > 0 ? Math.round((newLeads / total) * 100) : 0,
        color: "bg-sky-400",
        conversionRate: total > 0 ? (newLeads / total) * 100 : null,
        dropOffRate: null,
      },
      {
        key: "contacted",
        label: "Contactados",
        count: contacted,
        percentage: total > 0 ? Math.round((contacted / total) * 100) : 0,
        color: "bg-cyan-400",
        conversionRate:
          newLeads > 0 ? (contacted / newLeads) * 100 : null,
        dropOffRate:
          newLeads > 0
            ? ((newLeads - contacted) / newLeads) * 100
            : null,
      },
      {
        key: "qualified",
        label: "Cualificados",
        count: qualified,
        percentage: total > 0 ? Math.round((qualified / total) * 100) : 0,
        color: "bg-emerald-400",
        conversionRate:
          contacted > 0 ? (qualified / contacted) * 100 : null,
        dropOffRate:
          contacted > 0
            ? ((contacted - qualified) / contacted) * 100
            : null,
      },
      {
        key: "won",
        label: "Ganados",
        count: won,
        percentage: total > 0 ? Math.round((won / total) * 100) : 0,
        color: "bg-lime-400",
        conversionRate:
          qualified > 0 ? (won / qualified) * 100 : null,
        dropOffRate:
          qualified > 0 ? ((qualified - won) / qualified) * 100 : null,
      },
      {
        key: "lost",
        label: "Perdidos",
        count: lost,
        percentage: total > 0 ? Math.round((lost / total) * 100) : 0,
        color: "bg-rose-400",
        conversionRate: null,
        dropOffRate: null,
      },
    ];

    const maxValue = Math.max(...stages.map((s) => s.count), 1);
    const conversionRate =
      total > 0 ? Math.round((won / total) * 1000) / 10 : null;

    return {
      stages,
      total,
      conversionRate,
    };
  }, [overview]);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/analytics/overview");

      if (!response.ok) {
        throw new Error(
          `Error ${response.status} al cargar analytics`
        );
      }

      const result = await response.json();

      if (!result.ok || !result.overview) {
        throw new Error(
          result.error || "ANALYTICS_OVERVIEW_FAILED"
        );
      }

      setOverview(result.overview);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "No se pudieron cargar los datos de analytics."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const dashboardData = useMemo<AnalyticsDashboardData | null>(() => {
    if (!overview || !funnel) {
      return null;
    }

    return {
      overview,
      funnel,
      channels: [],
      insights: null,
      period: overview.period ?? "thisWeek",
    };
  }, [overview, funnel]);

  return {
    overview,
    funnel,
    isLoading,
    error,
    refetch,
  };
}
