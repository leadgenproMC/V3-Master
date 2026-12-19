"use client";

import {
  STRATEGY_CAPABILITIES,
  type StrategyCapability,
} from "@/features/marketing-approach/types/strategy.types";
import {
  BLUEPRINT_SECTIONS,
  type BlueprintSection,
} from "@/features/marketing-approach/types/strategy.types";

interface StrategyCapabilitiesPanelProps {
  blueprint: BlueprintSection[];
  selectedSectionId: string | null;
  onSelectSection: (sectionId: string | null) => void;
}

export default function StrategyCapabilitiesPanel({
  blueprint,
  selectedSectionId,
  onSelectSection,
}: StrategyCapabilitiesPanelProps) {
  return (
    <aside className="
      flex
      min-h-0
      min-w-0
      w-full
      flex-col
      overflow-hidden
      rounded-xl
      border
      border-white/10
      bg-[#09090b]
      p-4
      md:col-start-1
      md:row-start-1
    ">
      <div className="mb-4 shrink-0">
        <h2 className="text-sm font-semibold text-white">
          Capacidades de Estrategia
        </h2>
        <p className="mt-1 text-xs text-white/50">
          Selecciona una capacidad para definir su contenido en el blueprint estratégico.
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain ma-scrollbar-dark">
        <div className="space-y-2">
          {STRATEGY_CAPABILITIES.map((capability) => {
            const section = blueprint.find(
              (s) =>
                s.key === capability.id.replace(/-/g, "_")
            );

            const isSelected = selectedSectionId === section?.id;
            const isCompleted = section?.isCompleted ?? false;

            return (
              <button
                key={capability.id}
                type="button"
                onClick={() =>
                  onSelectSection(section?.id ?? null)
                }
                className={
                  isSelected
                    ? "flex w-full items-center justify-between gap-2 rounded-lg border border-[#6000fc] bg-[#6000fc]/[0.12] px-3 py-2.5 text-left text-xs font-medium text-white transition"
                    : "flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-xs font-medium text-white/70 transition hover:border-white/20 hover:bg-white/[0.05] hover:text-white"
                }
              >
                <span>
                  {capability.order}. {capability.name}
                </span>
                {isCompleted ? (
                  <span className="text-[#6000fc]">→</span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-6 border-t border-white/10 pt-4">
          <h2 className="text-sm font-semibold text-white">
            Tipo de Estrategia
          </h2>
          <p className="mt-1 text-xs text-white/50">
            Selecciona el tipo de estrategia comercial.
          </p>

          <div className="mt-3 space-y-2">
            {[
              { id: "business", label: "Business Marketing Strategy" },
              { id: "segment", label: "Market Segment Strategy" },
              { id: "prospect", label: "Prospect Strategy" },
              { id: "campaign", label: "Campaign Strategy" },
              { id: "growth", label: "Growth & Retention Strategy" },
            ].map((type) => (
              <button
                key={type.id}
                type="button"
                className="
                  flex
                  w-full
                  items-center
                  justify-between
                  gap-2
                  rounded-lg
                  border
                  border-white/10
                  px-3
                  py-2
                  text-left
                  text-xs
                  text-white/70
                  transition
                  hover:border-white/20
                  hover:bg-white/[0.04]
                  hover:text-white
                "
              >
                <span>{type.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
