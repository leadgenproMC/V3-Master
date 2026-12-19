"use client";

import Link from "next/link";
import { ChevronRight, Trash2, TrendingUp, TrendingDown, ShieldCheck } from "lucide-react";

import type { Competitor } from "@/features/markets/contracts/competitor.schema";

interface CompetitorsListProps {
  competitors: Competitor[];
  onCompetitorSelect?: (competitor: Competitor) => void;
  onDelete?: (competitor: Competitor) => void;
}

export default function CompetitorsList({
  competitors,
  onCompetitorSelect,
  onDelete,
}: CompetitorsListProps) {
  if (!competitors.length) {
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
        <ShieldCheck size={32} className="mx-auto text-white/20" />
        <h3 className="mt-4 text-sm font-semibold text-white">
          No hay competidores registrados
        </h3>
        <p className="mt-2 text-sm text-white/50">
          Crea tu primera ficha de competidor para comenzar a hacer inteligencia competitiva.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {competitors.map((competitor) => (
        <div
          key={competitor.id}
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
              {competitor.website ? (
                <Link
                  href={competitor.website}
                  target="_blank"
                  rel="noreferrer"
                  className="
                    block
                    truncate
                    text-sm
                    font-semibold
                    text-white
                    transition
                    hover:text-[#6000fc]
                  "
                >
                  {competitor.name}
                </Link>
              ) : (
                <span className="
                  block
                  truncate
                  text-sm
                  font-semibold
                  text-white
                  transition
                  hover:text-[#6000fc]
                ">
                  {competitor.name}
                </span>
              )}
              <p className="mt-1 text-xs text-zinc-400 truncate">
                {competitor.sector}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {competitor.positioning && (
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
                  text-zinc-400
                ">
                  <ShieldCheck size={10} />
                  {competitor.positioning.length > 30
                    ? competitor.positioning.slice(0, 30) + "..."
                    : competitor.positioning}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCompetitorSelect?.(competitor);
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
                    onDelete(competitor);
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

          {competitor.strengths || competitor.weaknesses || competitor.differentiation && (
            <div className="mt-3 pt-3 border-t border-white/5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {competitor.strengths && (
                <div className="bg-white/[0.03] rounded-lg p-3">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2">
                    Fortalezas
                  </p>
                  <p className="text-xs text-white/70 leading-5">
                    {competitor.strengths}
                  </p>
                </div>
              )}
              {competitor.weaknesses && (
                <div className="bg-white/[0.03] rounded-lg p-3">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2">
                    Debilidades
                  </p>
                  <p className="text-xs text-white/70 leading-5">
                    {competitor.weaknesses}
                  </p>
                </div>
              )}
              {competitor.differentiation && (
                <div className="bg-white/[0.03] rounded-lg p-3">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2">
                    Diferenciación
                  </p>
                  <p className="text-xs text-white/70 leading-5">
                    {competitor.differentiation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
