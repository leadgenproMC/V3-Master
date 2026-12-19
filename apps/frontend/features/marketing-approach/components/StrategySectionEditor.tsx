"use client";

import { useRef } from "react";
import type { PointerEvent } from "react";
import { X, Sparkles } from "lucide-react";

import type { BlueprintSection } from "@/features/marketing-approach/types/strategy.types";

interface StrategySectionEditorProps {
  selectedSection: BlueprintSection | null;
  onClose: () => void;
  onUpdateSection: (sectionId: string, content: string) => void;
  isSaving: boolean;
  onSave: () => Promise<void>;
  editorSheetHeight: number;
  onSheetHeightChange: (height: number) => void;
  isMobileSheet: boolean;
  onOpenAI: () => void;
  dictionary: {
    closeEditor: string;
    editor: string;
    editorDesc: string;
    saving: string;
    save: string;
    aiAssistant: string;
    placeholderSectionContent: string;
    resizeEditor: string;
  };
}

export default function StrategySectionEditor({
  selectedSection,
  onClose,
  onUpdateSection,
  isSaving,
  onSave,
  editorSheetHeight,
  onSheetHeightChange,
  isMobileSheet,
  onOpenAI,
  dictionary,
}: StrategySectionEditorProps) {
  const editorSheetResizeRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
  } | null>(null);

  if (!selectedSection) {
    return null;
  }

  const handleEditorSheetPointerDown = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    editorSheetResizeRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: editorSheetHeight,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleEditorSheetPointerMove = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    const resize = editorSheetResizeRef.current;

    if (!resize) {
      return;
    }

    const viewportHeight = window.innerHeight;

    if (!viewportHeight) {
      return;
    }

    const deltaY = resize.startY - event.clientY;
    const deltaHeight = (deltaY / viewportHeight) * 100;
    const nextHeight = Math.min(
      90,
      Math.max(20, resize.startHeight + deltaHeight)
    );

    onSheetHeightChange(nextHeight);
  };

  const handleEditorSheetPointerUp = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    if (!editorSheetResizeRef.current) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    editorSheetResizeRef.current = null;
  };

  const editorContent = (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain ma-scrollbar-dark px-4 pb-4">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white">
            {selectedSection.title}
          </h3>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">
            {selectedSection.key}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="
            flex
            h-10
            w-10
            shrink-0
            items-center
            justify-center
            rounded-lg
            text-white/60
            transition
            hover:bg-white/10
            hover:text-white
            focus-visible:ring-2
            focus-visible:ring-white/50
          "
          aria-label={dictionary.closeEditor}
        >
          <X size={18} />
        </button>
      </div>

      <textarea
        value={selectedSection.content}
        onChange={(e) =>
          onUpdateSection(selectedSection.id, e.target.value)
        }
        placeholder={dictionary.placeholderSectionContent}
        className="
          min-h-[300px]
          w-full
          rounded-xl
          border
          border-white/10
          bg-white/[0.03]
          px-4
          py-3
          text-sm
          text-zinc-300
          placeholder:text-zinc-500
          outline-none
          transition-all
          duration-200
          hover:border-[#6000fc]/50
          focus:border-[#6000fc]/50
          focus:ring-1
          focus:ring-[#6000fc]/20
          resize-none
        "
      />

      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-zinc-500">
          {selectedSection.content.length} caracteres
        </span>
        <button
          type="button"
          onClick={onOpenAI}
          aria-label={dictionary.aiAssistant}
          className="
            inline-flex
            items-center
            gap-2
            rounded-lg
            border
            border-[#6000fc]/30
            bg-[#6000fc]/[0.10]
            px-3
            py-2
            text-xs
            font-medium
            text-[#6000fc]
            transition
            hover:bg-[#6000fc]/[0.16]
          "
        >
          <Sparkles size={14} strokeWidth={1.7} />
          <span>{dictionary.aiAssistant}</span>
        </button>
      </div>
    </div>
  );

  if (isMobileSheet) {
    return (
      <aside
        className="
          fixed
          inset-x-0
          bottom-0
          z-50
          flex
          flex-col
          overflow-hidden
          rounded-t-2xl
          border-t
          border-white/10
          bg-[#09090b]
          shadow-2xl
          md:hidden
        "
        style={{
          height: `${editorSheetHeight}vh`,
        }}
      >
        <div
          role="separator"
          aria-label={dictionary.resizeEditor}
          aria-orientation="horizontal"
          onPointerDown={handleEditorSheetPointerDown}
          onPointerMove={handleEditorSheetPointerMove}
          onPointerUp={handleEditorSheetPointerUp}
          onPointerCancel={handleEditorSheetPointerUp}
          className="
            flex
            h-5
            shrink-0
            cursor-row-resize
            touch-none
            items-center
            justify-center
          "
        >
          <div className="h-1 w-12 rounded-full bg-white/15" />
        </div>

        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">
          {dictionary.editor}
            </h2>
            <p className="mt-1 text-xs text-white/50">
          {dictionary.editorDesc}
            </p>
          </div>
          <button
            type="button"
          aria-label={dictionary.closeEditor}
            title={dictionary.closeEditor}
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/50"
          >
            <X size={18} />
          </button>
        </div>

        {editorContent}

        <div className="mt-4 shrink-0 border-t border-white/10 pt-4 px-4 pb-4 flex flex-col gap-2">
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
        </div>
      </aside>
    );
  }

  return (
    <aside
      className="
        hidden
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
        md:col-start-5
        md:row-start-1
        md:flex
      "
    >
      <div className="mb-4 shrink-0">
        <h2 className="text-sm font-semibold text-white">
          Editor de Sección
        </h2>
        <p className="mt-1 text-xs text-white/50">
          Edita el contenido de cada sección del Marketing Strategy Blueprint.
        </p>
      </div>

      {editorContent}

      <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-4">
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
      </div>
    </aside>
  );
}
