"use client";

import {
  BLUEPRINT_SECTIONS,
  type BlueprintSection,
} from "@/features/marketing-approach/types/strategy.types";

interface StrategyBlueprintCanvasProps {
  blueprint: BlueprintSection[];
  selectedSectionId: string | null;
  onSelectSection: (sectionId: string | null) => void;
  onUpdateSection: (sectionId: string, content: string) => void;
  isSaving: boolean;
  onSave: () => Promise<void>;
  saveError: string | null;
  workspaceId: string;
  locale: string;
  dictionary: {
    status: {
      completed: string;
      draft: string;
    };
    placeholderSectionContent: string;
    save: string;
    saving: string;
  };
}

export default function StrategyBlueprintCanvas({
  blueprint,
  selectedSectionId,
  onSelectSection,
  onUpdateSection,
  isSaving,
  onSave,
  saveError,
  workspaceId,
  locale,
  dictionary,
}: StrategyBlueprintCanvasProps) {
  return (
    <section className="
      min-h-0
      min-w-0
      w-full
      overflow-hidden
      rounded-xl
      border
      border-white/10
      bg-[#09090b]
      md:col-start-3
      md:row-start-1
    ">
      <div className="p-6 h-full overflow-y-auto">
        <h2 className="text-xl font-semibold text-white mb-2">
          Marketing Strategy Blueprint
        </h2>
        <p className="text-sm text-zinc-400 mb-6">
          Documento estratégico estructurado con todas las secciones de tu plan de marketing y ventas.
        </p>

        <div className="space-y-4">
          {blueprint.map((section) => {
            const isSelected = selectedSectionId === section.id;

            return (
              <div
                key={section.id}
                className={
                  isSelected
                    ? "rounded-xl border border-[#6000fc] bg-[#6000fc]/[0.08] p-5 transition-colors duration-200"
                    : "rounded-xl border border-white/10 bg-white/[0.03] p-5 transition-colors duration-200 hover:border-white/20"
                }
              >
                <div
                  className="
                    flex
                    items-start
                    justify-between
                    gap-3
                    mb-3
                    cursor-pointer
                  "
                  onClick={() => onSelectSection(section.id)}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                      {section.order}
                    </span>
                    <h3 className="text-sm font-semibold text-white truncate">
                      {section.title}
                    </h3>
                  </div>
                  <span className={
                    section.isCompleted
                      ? "inline-flex items-center gap-1 rounded-full border border-[#0CB740] bg-[#0CB740]/[0.12] px-2 py-0.5 text-[10px] text-[#0CB740]"
                      : "inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-zinc-500"
                  }>
                    {section.isCompleted ? dictionary.status.completed : dictionary.status.draft}
                  </span>
                </div>

                <div className="prose prose-sm text-zinc-400 max-w-none">
                  {section.content || (
                    <p className="italic text-zinc-500">
                      {dictionary.placeholderSectionContent}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {saveError ? (
          <div className="mt-4 rounded-lg border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-300">
            {saveError}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="
              flex
              items-center
              justify-center
              rounded-lg
              bg-[#6000fc]
              px-4
              py-2.5
              text-sm
              font-medium
              text-white
              transition
              hover:bg-[#6d18ff]
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            {isSaving ? dictionary.saving : dictionary.save}
          </button>
          <button
            type="button"
            onClick={() => {}}
            className="
              flex
              items-center
              justify-center
              rounded-lg
              border
              border-white/10
              px-4
              py-2.5
              text-sm
              text-white/70
              transition
              hover:bg-white/[0.04]
              hover:text-white
            "
          >
            Ver estrategias
          </button>
        </div>
      </div>
    </section>
  );
}
