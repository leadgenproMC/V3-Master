"use client";

import { useCallback, useRef, useState } from "react";
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent,
} from "react";
import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";

import AIChat from "@/core/ai-engine/components/AIChat";
import StrategyCapabilitiesPanel from "./StrategyCapabilitiesPanel";
import StrategyBlueprintCanvas from "./StrategyBlueprintCanvas";
import StrategySectionEditor from "./StrategySectionEditor";
import { createInitialBlueprint } from "./utils/initial-blueprint";

interface MarketingApproachClientProps {
  workspaceId: string;
  locale: string;
  prospectWorkspaceId?: string | null;
  leadId?: string | null;
  dictionary: {
    title: string;
    status: {
      completed: string;
      draft: string;
    };
    placeholderSectionContent: string;
    save: string;
    saving: string;
    resizeCapabilities: string;
    resizeEditor: string;
    closeEditor: string;
    editor: string;
    editorDesc: string;
    aiAssistant: string;
    aiPlaceholder: string;
    aiEmptyMessage: string;
    aiSending: string;
    aiSend: string;
    aiClose: string;
    resizeAi: string;
  };
}

type MarketingApproachStyle = CSSProperties & {
  "--marketing-approach-capabilities-width": string;
  "--marketing-approach-editor-width": string;
  "--marketing-approach-ai-divider-width": string;
  "--marketing-approach-ai-panel-width": string;
  "--marketing-ai-sheet-height": string;
};

export default function MarketingApproachClient({
  workspaceId,
  locale,
  prospectWorkspaceId,
  leadId,
  dictionary,
}: MarketingApproachClientProps) {
  const router = useRouter();

  const [blueprint, setBlueprint] = useState(createInitialBlueprint());
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null
  );

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [desktopPanelSizes, setDesktopPanelSizes] = useState({
    capabilities: 256,
    editor: 352,
  });

  const desktopResizeRef = useRef<{
    panel: "capabilities" | "editor";
    pointerId: number;
    startX: number;
    startSize: number;
  } | null>(null);

  const [editorSheetHeight, setEditorSheetHeight] = useState(50);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiHasOpened, setAiHasOpened] = useState(false);
  const [aiSheetHeight, setAiSheetHeight] = useState(50);
  const aiSheetResizeRef = useRef<{
    startY: number;
    startHeight: number;
  } | null>(null);

  const handleOpenAI = useCallback(() => {
    setAiHasOpened(true);
    setAiOpen(true);
  }, []);

  const handleToggleAI = useCallback(() => {
    setAiHasOpened(true);
    setAiOpen((open) => !open);
  }, []);

  const handleDesktopResizeStart = useCallback(
    (
      event: PointerEvent<HTMLDivElement>,
      panel: "capabilities" | "editor"
    ) => {
      event.preventDefault();

      desktopResizeRef.current = {
        panel,
        pointerId: event.pointerId,
        startX: event.clientX,
        startSize: desktopPanelSizes[panel],
      };

      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [desktopPanelSizes]
  );

  const handleDesktopResizeMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const resize = desktopResizeRef.current;

      if (!resize) {
        return;
      }

      const delta = event.clientX - resize.startX;

      setDesktopPanelSizes((current) => {
        if (resize.panel === "capabilities") {
          return {
            ...current,
            capabilities: Math.min(
              420,
              Math.max(192, resize.startSize + delta)
            ),
          };
        }

        return {
          ...current,
          editor: Math.min(
            520,
            Math.max(280, resize.startSize - delta)
          ),
        };
      });
    },
    []
  );

  const handleDesktopResizeEnd = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      desktopResizeRef.current = null;

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    []
  );

  const handleAiSheetPointerDown = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    aiSheetResizeRef.current = {
      startY: event.clientY,
      startHeight: aiSheetHeight,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleAiSheetPointerMove = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    const resize = aiSheetResizeRef.current;
    if (!resize || window.innerHeight <= 0) {
      return;
    }

    const deltaHeight =
      ((resize.startY - event.clientY) / window.innerHeight) * 100;
    setAiSheetHeight(
      Math.min(90, Math.max(20, resize.startHeight + deltaHeight))
    );
  };

  const handleAiSheetPointerUp = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    aiSheetResizeRef.current = null;
  };

  const handleAiSheetKeyDown = (
    event: KeyboardEvent<HTMLDivElement>
  ) => {
    const direction =
      event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
    if (!direction) {
      return;
    }

    event.preventDefault();
    setAiSheetHeight((height) =>
      Math.min(90, Math.max(20, height + direction * 5))
    );
  };

  const selectedSection = blueprint.find(
    (section) => section.id === selectedSectionId
  );

  const handleSelectSection = useCallback((sectionId: string | null) => {
    setSelectedSectionId(sectionId);
  }, []);

  const handleUpdateSection = useCallback(
    (sectionId: string, content: string) => {
      setBlueprint((prev) =>
        prev.map((section) => {
          if (section.id !== sectionId) {
            return section;
          }

          return {
            ...section,
            content,
            isCompleted: content.trim().length > 0,
          };
        })
      );
    },
    []
  );

  const handleSaveBlueprint = useCallback(async () => {
    if (isSaving) {
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      const response = await fetch(
        "/api/marketing-approach/strategy",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            workspaceId,
            prospectWorkspaceId,
            leadId,
            sections: blueprint,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.error || "ERROR_SAVING_STRATEGY"
        );
      }

      router.push(
        `/${locale}/workspace/${workspaceId}/marketing-approach`
      );
    } catch (error) {
      console.error("SAVE MARKETING STRATEGY ERROR", error);

      setSaveError(
        error instanceof Error
          ? error.message
          : "ERROR_SAVING_STRATEGY"
      );
    } finally {
      setIsSaving(false);
    }
  }, [
    blueprint,
    isSaving,
    locale,
    leadId,
    prospectWorkspaceId,
    router,
    workspaceId,
  ]);

  const capabilitiesWidth = aiOpen
    ? "18%"
    : `${desktopPanelSizes.capabilities}px`;
  const editorWidth = aiOpen
    ? "22%"
    : `${desktopPanelSizes.editor}px`;

  return (
    <div className="flex w-full min-w-0 flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-white/10 px-6 py-4">
        <h1 className="flex-1 text-lg font-semibold text-white">
          {dictionary.title}
        </h1>
        <div className="shrink-0">
          <button
            type="button"
            onClick={handleToggleAI}
            aria-expanded={aiOpen}
            aria-controls="marketing-approach-ai-panel"
            className="inline-flex items-center gap-2 rounded-lg border border-[#6000fc]/30 bg-[#6000fc]/[0.10] px-3 py-2 text-sm font-medium text-white transition hover:bg-[#6000fc]/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6000fc]"
          >
            <Sparkles size={16} strokeWidth={1.7} className="text-[#6000fc]" />
            <span>{dictionary.aiAssistant}</span>
          </button>
        </div>
      </header>
      <div className="h-[50vh] min-h-0 min-w-0 w-full flex-none overflow-y-auto overscroll-contain px-0 py-4 ma-scrollbar-dark">
        <div
          className="
            grid
            h-full
            min-h-0
            min-w-0
            w-full
            grid-cols-1
            grid-rows-[minmax(200px,30dvh)_minmax(360px,1fr)]
            gap-0
            overflow-visible
            transition-[grid-template-columns]
            duration-300
            ease-in-out
            md:grid-cols-[var(--marketing-approach-capabilities-width)_0.5rem_minmax(0,1fr)_0.5rem_var(--marketing-approach-editor-width)_var(--marketing-approach-ai-divider-width)_var(--marketing-approach-ai-panel-width)]
            md:grid-rows-[1fr]
            md:overflow-hidden
          "
          style={{
            "--marketing-approach-capabilities-width": capabilitiesWidth,
            "--marketing-approach-editor-width": editorWidth,
            "--marketing-approach-ai-divider-width": aiOpen ? "0.5rem" : "0px",
            "--marketing-approach-ai-panel-width": aiOpen ? "25%" : "0px",
            "--marketing-ai-sheet-height": `${aiSheetHeight}dvh`,
          } as MarketingApproachStyle}
        >
          <StrategyCapabilitiesPanel
            blueprint={blueprint}
            selectedSectionId={selectedSectionId}
            onSelectSection={handleSelectSection}
          />

          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={dictionary.resizeCapabilities}
            className={
              aiOpen
                ? "hidden"
                : "hidden md:block touch-none bg-transparent md:col-start-2 md:row-start-1 md:h-full md:w-2 md:cursor-col-resize"
            }
            onPointerDown={(event) => {
              if (
                window.matchMedia("(min-width: 768px)").matches
              ) {
                handleDesktopResizeStart(event, "capabilities");
              }
            }}
            onPointerMove={(event) => {
              if (
                window.matchMedia("(min-width: 768px)").matches
              ) {
                handleDesktopResizeMove(event);
              }
            }}
            onPointerUp={(event) => {
              if (
                window.matchMedia("(min-width: 768px)").matches
              ) {
                handleDesktopResizeEnd(event);
              }
            }}
            onPointerCancel={(event) => {
              if (
                window.matchMedia("(min-width: 768px)").matches
              ) {
                handleDesktopResizeEnd(event);
              }
            }}
          />

          <StrategyBlueprintCanvas
            blueprint={blueprint}
            selectedSectionId={selectedSectionId}
            onSelectSection={handleSelectSection}
            onUpdateSection={handleUpdateSection}
            isSaving={isSaving}
            onSave={handleSaveBlueprint}
            saveError={saveError}
            workspaceId={workspaceId}
            locale={locale}
            dictionary={dictionary}
          />

          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={dictionary.resizeEditor}
            className={
              aiOpen
                ? "hidden"
                : "hidden md:block touch-none bg-transparent md:col-start-4 md:row-start-1 md:h-full md:w-2 md:cursor-col-resize"
            }
            onPointerDown={(event) => {
              if (
                window.matchMedia("(min-width: 768px)").matches
              ) {
                handleDesktopResizeStart(event, "editor");
              }
            }}
            onPointerMove={(event) => {
              if (
                window.matchMedia("(min-width: 768px)").matches
              ) {
                handleDesktopResizeMove(event);
              }
            }}
            onPointerUp={(event) => {
              if (
                window.matchMedia("(min-width: 768px)").matches
              ) {
                handleDesktopResizeEnd(event);
              }
            }}
            onPointerCancel={(event) => {
              if (
                window.matchMedia("(min-width: 768px)").matches
              ) {
                handleDesktopResizeEnd(event);
              }
            }}
          />

          <StrategySectionEditor
            selectedSection={selectedSection ?? null}
            onClose={() => setSelectedSectionId(null)}
            onUpdateSection={handleUpdateSection}
            isSaving={isSaving}
            onSave={handleSaveBlueprint}
            editorSheetHeight={editorSheetHeight}
            onSheetHeightChange={setEditorSheetHeight}
            isMobileSheet={false}
            onOpenAI={handleOpenAI}
            dictionary={dictionary}
          />

          <div
            aria-hidden="true"
            className="hidden bg-transparent md:col-start-6 md:row-start-1 md:block"
          />

          <aside
            id="marketing-approach-ai-panel"
            aria-hidden={!aiOpen}
            inert={!aiOpen}
            className={
              aiOpen
                ? "fixed inset-x-0 bottom-0 z-[60] flex min-h-0 flex-col overflow-hidden rounded-t-2xl bg-[#09090b] p-3 shadow-2xl transition-opacity duration-300 max-md:[height:var(--marketing-ai-sheet-height)] md:static md:col-start-7 md:row-start-1 md:z-auto md:h-full md:w-full md:min-w-0 md:rounded-xl md:bg-transparent md:p-0 md:shadow-none md:opacity-100 md:pointer-events-auto"
                : "hidden md:col-start-7 md:row-start-1 md:flex md:h-full md:w-full md:min-w-0 md:overflow-hidden md:opacity-0 md:pointer-events-none md:transition-opacity md:duration-300"
            }
          >
            {aiHasOpened && (
              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <div
                  role="separator"
                  aria-orientation="horizontal"
                  aria-label={dictionary.resizeAi}
                  aria-valuemin={20}
                  aria-valuemax={90}
                  aria-valuenow={Math.round(aiSheetHeight)}
                  tabIndex={0}
                  onKeyDown={handleAiSheetKeyDown}
                  onPointerDown={handleAiSheetPointerDown}
                  onPointerMove={handleAiSheetPointerMove}
                  onPointerUp={handleAiSheetPointerUp}
                  onPointerCancel={handleAiSheetPointerUp}
                  className="flex h-5 shrink-0 cursor-row-resize touch-none items-center justify-center md:hidden"
                >
                  <div className="h-1 w-12 rounded-full bg-white/15" />
                </div>
                <AIChat
                  workspaceId={workspaceId}
                  capability="strategy"
                  context={{
                    page: "marketing-approach",
                    blueprint: blueprint.map((section) => ({
                      title: section.title,
                      content: section.content,
                      isCompleted: section.isCompleted,
                    })),
                    selectedSection: selectedSection
                      ? {
                          title: selectedSection.title,
                          content: selectedSection.content,
                        }
                      : null,
                  }}
                  title={dictionary.aiAssistant}
                  placeholder={dictionary.aiPlaceholder}
                  language={locale}
                  emptyMessage={dictionary.aiEmptyMessage}
                  sendingLabel={dictionary.aiSending}
                  sendLabel={dictionary.aiSend}
                  closeLabel={dictionary.aiClose}
                  onClose={() => setAiOpen(false)}
                />
              </div>
            )}
          </aside>
        </div>

        {/* Sheet móvil: Editor de sección */}
        {selectedSection && (
          <StrategySectionEditor
            selectedSection={selectedSection ?? null}
            onClose={() => setSelectedSectionId(null)}
            onUpdateSection={handleUpdateSection}
            isSaving={isSaving}
            onSave={handleSaveBlueprint}
            editorSheetHeight={editorSheetHeight}
            onSheetHeightChange={setEditorSheetHeight}
            isMobileSheet={true}
            onOpenAI={handleOpenAI}
            dictionary={dictionary}
          />
        )}

      </div>
    </div>
  );
}
