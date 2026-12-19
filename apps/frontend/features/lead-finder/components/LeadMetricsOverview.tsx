"use client";

import { CalendarDays, Database, TrendingUp } from "lucide-react";

import type {
  LeadMetrics,
} from "@/features/lead-finder/types/lead-metrics.types";
import type {
  LeadFinderPageCopy,
} from "@/features/lead-finder/types/lead-finder-page-copy.types";

interface LeadMetricsOverviewProps {
  metrics: LeadMetrics;
  copy: LeadFinderPageCopy["metrics"];
}

export default function LeadMetricsOverview({
  metrics,
  copy,
}: LeadMetricsOverviewProps) {
  return (
    <section className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <div
        className="
          rounded-lg
          border
          border-white/10
          bg-white/[0.04]
          px-4
          py-3
        "
      >
        <p className="text-xs text-white/50">
          {copy.total}
        </p>

        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-xl font-semibold text-white">
            {metrics.total.toLocaleString()}
          </span>
          <Database
            size={15}
            strokeWidth={1.7}
            className="text-zinc-400"
          />
        </div>
      </div>

      <div
        className="
          rounded-lg
          border
          border-white/10
          bg-white/[0.04]
          px-4
          py-3
        "
      >
        <p className="text-xs text-white/50">
          {copy.thisWeek}
        </p>

        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-xl font-semibold text-white">
            {metrics.thisWeek.toLocaleString()}
          </span>
          <CalendarDays
            size={15}
            strokeWidth={1.7}
            className="text-zinc-400"
          />
        </div>
      </div>

      <div
        className="
          rounded-lg
          border
          border-white/10
          bg-white/[0.04]
          px-4
          py-3
        "
      >
        <p className="text-xs text-white/50">
          {copy.thisMonth}
        </p>

        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-xl font-semibold text-white">
            {metrics.thisMonth.toLocaleString()}
          </span>
          <TrendingUp
            size={15}
            strokeWidth={1.7}
            className="text-zinc-400"
          />
        </div>
      </div>
    </section>
  );
}





