"use client";

import Link from "next/link";
import {
  ChevronRight,
  Trash2,
  Edit3,
  FileText,
  BarChart3,
  Target,
  ShieldCheck,
} from "lucide-react";

import type { MarketIntelligenceReport } from "@/features/markets/contracts/report.schema";
import { reportStatusLabels } from "@/features/markets/contracts/report.schema";

interface ReportsListProps {
  reports: MarketIntelligenceReport[];
  onReportSelect?: (report: MarketIntelligenceReport) => void;
  onDelete?: (report: MarketIntelligenceReport) => void;
}

export default function ReportsList({
  reports,
  onReportSelect,
  onDelete,
}: ReportsListProps) {
  if (!reports.length) {
    return (
      <div className="
        rounded-xl
        border
        border-dashed
        border-white/10
        bg-black/25
        px-6
        py-12
        text-center
      ">
        <FileText size={32} className="mx-auto text-white/20" />
        <h3 className="mt-4 text-sm font-semibold text-white">
          No hay informes generados
        </h3>
        <p className="mt-2 text-sm text-white/50">
          Crea tu primer informe de inteligencia de mercado.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reports.map((report) => (
        <div
          key={report.id}
          className="
            group
            rounded-xl
            border
            border-white/10
            bg-white/[0.025]
            p-4
            transition
            hover:border-[#6000fc]/50
            hover:bg-white/[0.05]
          "
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-white truncate">
                {report.title}
              </h3>
              <p className="mt-1 text-xs text-zinc-400 truncate">
                {report.description ?? "Sin descripción"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="
                  inline-flex
                  items-center
                  gap-1
                  rounded
                  border
                  px-2
                  py-0.5
                  text-[10px]
                  border-white/10
                  text-zinc-400
                ">
                  {report.report_type}
                </span>
                <span className="
                  inline-flex
                  items-center
                  gap-1
                  rounded
                  border
                  px-2
                  py-0.5
                  text-[10px]
                  border-white/10
                  text-zinc-400
                ">
                  {report.modality}
                </span>
                <span className="
                  inline-flex
                  items-center
                  gap-1
                  rounded
                  border
                  px-2
                  py-0.5
                  text-[10px]
                  border-[#6000fc]/30
                  bg-[#6000fc]/[0.10]
                  text-[#6000fc]
                ">
                  {reportStatusLabels[report.status as keyof typeof reportStatusLabels] ?? report.status}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onReportSelect?.(report);
                }}
                className="
                  flex
                  h-9
                  w-9
                  shrink-0
                  items-center
                  justify-center
                  rounded-lg
                  border
                  border-white/10
                  text-zinc-400
                  transition
                  hover:bg-white/5
                  hover:text-white
                  hover:border-white/20
                "
                aria-label="Ver detalles"
              >
                <ChevronRight size={14} />
              </button>
              {onDelete && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(report);
                  }}
                  className="
                    flex
                    h-9
                    w-9
                    shrink-0
                    items-center
                    justify-center
                    rounded-lg
                    border
                    border-white/10
                    text-rose-400/60
                    transition
                    hover:bg-rose-500/10
                    hover:text-rose-400
                  "
                  aria-label="Eliminar"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          {report.executive_summary && (
            <div className="mt-3 pt-3 border-t border-white/5">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2">
                Resumen ejecutivo
              </p>
              <p className="text-xs text-white/70 leading-5 line-clamp-3">
                {report.executive_summary}
              </p>
            </div>
          )}

          <div className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
            <span>
              v{report.version}
            </span>
            <span>
              {new Date(report.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
