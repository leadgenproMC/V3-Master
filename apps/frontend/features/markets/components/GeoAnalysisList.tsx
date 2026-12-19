"use client";

import Link from "next/link";
import { MapPin, ChevronRight, Trash2 } from "lucide-react";

import type { MarketGeoAnalysis } from "@/features/markets/contracts/geo-scenario.schema";
import { demandLevelLabels } from "@/features/markets/contracts/geo-scenario.schema";

interface GeoAnalysisListProps {
  analyses: MarketGeoAnalysis[];
  onSelect?: (analysis: MarketGeoAnalysis) => void;
  onDelete?: (analysis: MarketGeoAnalysis) => void;
}

export default function GeoAnalysisList({
  analyses,
  onSelect,
  onDelete,
}: GeoAnalysisListProps) {
  if (!analyses.length) {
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
        <MapPin size={32} className="mx-auto text-white/20" />
        <h3 className="mt-4 text-sm font-semibold text-white">
          No hay análisis geográficos
        </h3>
        <p className="mt-2 text-sm text-white/50">
          Analiza mercados por país, región o ciudad para identificar
          oportunidades de expansión.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {analyses.map((analysis) => (
        <div
          key={analysis.id}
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
                {analysis.country}
                {analysis.region && `, ${analysis.region}`}
                {analysis.city && `, ${analysis.city}`}
              </h3>
              <p className="mt-1 text-xs text-zinc-400 truncate">
                {analysis.sector}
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
                  {demandLevelLabels[
                    analysis.demand_level as keyof typeof demandLevelLabels
                  ] ?? analysis.demand_level}
                </span>
                <span className="
                  inline-flex
                  items-center
                  gap-1
                  rounded
                  border
                  border-white/10
                  px-2
                  py-0.5
                  text-[10px]
                  text-zinc-500
                ">
                  <MapPin size={10} />
                  {analysis.competitor_count} competidores
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect?.(analysis);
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
                    onDelete(analysis);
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

          {analysis.expansion_potential && (
            <div className="mt-3 pt-3 border-t border-white/5">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2">
                Potencial de expansión
              </p>
              <p className="text-xs text-white/70 leading-5 line-clamp-2">
                {analysis.expansion_potential}
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
