"use client";

import type { DashboardSummary } from "../types/dashboard-summary.types";

interface DashboardFooterProps {
  summary: DashboardSummary;
  locale: string;
}

export function DashboardFooter({
  summary,
  locale,
}: DashboardFooterProps) {
  const dateFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <p className="text-right text-[11px] text-white/35">
      {dateFormat.format(new Date(summary.generatedAt))}
    </p>
  );
}
