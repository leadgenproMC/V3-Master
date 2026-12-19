"use client";

import Link from "next/link";
import { Target, ChevronRight, Trash2, Clock } from "lucide-react";

import type { MarketScenarioSimulation } from "@/features/markets/contracts/geo-scenario.schema";
import {
  scenarioTypeLabels,
  scenarioStatusLabels,
} from "@/features/markets/contracts/geo-scenario.schema";

interface ScenarioListProps {
  scenarios: MarketScenarioSimulation[];
  onSelect?: (scenario: MarketScenarioSimulation) => void;
  onDelete?: (scenario: MarketScenarioSimulation) => void;
}

export default function ScenarioList({
  scenarios,
  onSelect,
  onDelete,
}: ScenarioListProps) {
  if (!scenarios.length) {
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
        <Target size={32} className="mx-auto text-white/20" />
        <h3 className="mt-4 text-sm font-semibold text-white">
          No hay escenarios simulados
        </h3>
        <p className="mt-2 text-sm text-white/50">
          Simula guerras de precios, entrada de competidores, expansión
          internacional y otros escenarios estratégicos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {scenarios.map((scenario) => (
        <div
          key={scenario.id}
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
                {scenario.name}
              </h3>
              <p className="mt-1 text-xs text-zinc-400 truncate">
                {scenarioTypeLabels[
                  scenario.scenario_type as keyof typeof scenarioTypeLabels
                ] ?? scenario.scenario_type}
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
                  {scenarioStatusLabels[
                    scenario.status as keyof typeof scenarioStatusLabels
                  ] ?? scenario.status}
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
                  <Clock size={10} />
                  {scenario.time_horizon || "Sin definir"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect?.(scenario);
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
                    onDelete(scenario);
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

          {scenario.hypothesis && (
            <div className="mt-3 pt-3 border-t border-white/5">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2">
                Hipótesis
              </p>
              <p className="text-xs text-white/70 leading-5 line-clamp-2">
                {scenario.hypothesis}
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
