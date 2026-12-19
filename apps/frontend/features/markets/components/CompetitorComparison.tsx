"use client";

import { useState } from "react";

import CompetitorCard from "./CompetitorCard";
import type { Competitor } from "@/features/markets/contracts/competitor.schema";

interface CompetitorComparisonProps {
  competitors: Competitor[];
  onCompetitorDeselect?: (competitorId: string) => void;
}

export default function CompetitorComparison({
  competitors,
  onCompetitorDeselect,
}: CompetitorComparisonProps) {
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  if (!competitors.length) {
    return null;
  }

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">
          Comparativa de competidores
        </h2>
        <p className="text-xs text-zinc-500">
          {competitors.length} de 3 competidores seleccionados
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {competitors.map((competitor) => (
          <div
            key={competitor.id}
            className="group cursor-pointer"
            onClick={() =>
              setHighlightedId(highlightedId === competitor.id ? null : competitor.id)
            }
          >
            <CompetitorCard
              competitor={competitor}
              highlight={highlightedId === competitor.id}
            />
            {onCompetitorDeselect && highlightedId === competitor.id && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCompetitorDeselect(competitor.id);
                }}
                className="
                  mt-3
                  flex
                  w-full
                  items-center
                  justify-center
                  gap-1
                  rounded-lg
                  border
                  border-white/10
                  px-3
                  py-1.5
                  text-xs
                  text-zinc-500
                  transition
                  hover:bg-white/5
                  hover:text-white
                "
              >
                <span className="text-[10px]">×</span>
                Quitar
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
