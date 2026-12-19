"use client";

import {
  FileText,
  BarChart3,
  Target,
  ShieldCheck,
  Users,
  Clock,
} from "lucide-react";

import type { MarketIntelligenceReport } from "@/features/markets/contracts/report.schema";
import { reportStatusLabels } from "@/features/markets/contracts/report.schema";

interface ReportCardProps {
  report: MarketIntelligenceReport;
  highlight?: boolean;
}

export default function ReportCard({
  report,
  highlight = false,
}: ReportCardProps) {
  return (
    <div
      className={`
        rounded-xl
        border
        p-5
        transition-colors
        duration-200
        ${highlight
          ? "border-[#6000fc]/60 bg-[#6000fc]/[0.08]"
          : "border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
        }
      `}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
            Informe de inteligencia
          </p>
          <h2 className="mt-1 text-lg font-semibold text-white truncate">
            {report.title}
          </h2>
          <p className="mt-1 text-sm text-zinc-400 truncate">
            {report.report_type}
          </p>
        </div>
        <div className="flex items-center gap-1 text-xs">
          <FileText size={14} className="text-white/50" />
          <span className="text-zinc-500">
            v{report.version}
          </span>
        </div>
      </div>

      {report.description && (
        <div className="mb-4">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
            Descripción
          </p>
          <p className="text-sm leading-6 text-white/80 whitespace-pre-wrap">
            {report.description}
          </p>
        </div>
      )}

      <div className="space-y-3">
        {report.executive_summary && (
          <div className="pt-3 border-t border-white/5 first:border-t-0">
            <div className="flex items-start gap-2 mb-1">
              <ShieldCheck size={14} className="text-zinc-500 shrink-0" />
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                Resumen ejecutivo
              </p>
            </div>
            <p className="text-sm leading-6 text-white/80 whitespace-pre-wrap">
              {report.executive_summary}
            </p>
          </div>
        )}
        {report.conclusions && (
          <div className="pt-3 border-t border-white/5">
            <div className="flex items-start gap-2 mb-1">
              <Target size={14} className="text-zinc-500 shrink-0" />
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                Conclusiones
              </p>
            </div>
            <p className="text-sm leading-6 text-white/80 whitespace-pre-wrap">
              {report.conclusions}
            </p>
          </div>
        )}
        {report.recommendations && (
          <div className="pt-3 border-t border-white/5">
            <div className="flex items-start gap-2 mb-1">
              <Users size={14} className="text-zinc-500 shrink-0" />
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                Recomendaciones
              </p>
            </div>
            <p className="text-sm leading-6 text-white/80 whitespace-pre-wrap">
              {report.recommendations}
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
        <Clock size={14} className="shrink-0" />
        <span>
          {new Date(report.created_at).toLocaleDateString()}
        </span>
        <span className="w-px bg-white/10" />
        <span>
          {reportStatusLabels[report.status as keyof typeof reportStatusLabels] ?? report.status}
        </span>
      </div>
    </div>
  );
}
