"use client";

import { useState, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

interface CalendarLayoutProps {
  children: React.ReactNode;
  sidebar?: React.ReactNode;
  editor?: React.ReactNode;
}

interface CalendarPanelResizeHandleProps {
  onResizeStart: (e: React.PointerEvent) => void;
}

function CalendarPanelResizeHandle({
  onResizeStart,
}: CalendarPanelResizeHandleProps) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      className="w-1 bg-transparent lg:w-2 lg:cursor-col-resize"
      onPointerDown={onResizeStart}
    />
  );
}

export function CalendarLayout({
  children,
  sidebar,
  editor,
}: CalendarLayoutProps) {
  const [
    paletteWidth,
    setPaletteWidth,
  ] = useState<number | null>(null);

  const [
    editorWidth,
    setEditorWidth,
  ] = useState<number | null>(null);

  const [
    isDraggingPalette,
    setIsDraggingPalette,
  ] = useState(false);

  const [
    isDraggingEditor,
    setIsDraggingEditor,
  ] = useState(false);

  const handlePaletteResizeStart = useCallback(
    (event: React.PointerEvent) => {
      setIsDraggingPalette(true);
    },
    []
  );

  const handleEditorResizeStart = useCallback(
    (event: React.PointerEvent) => {
      setIsDraggingEditor(true);
    },
    []
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      <div
        className="
          flex
          h-full
          min-h-0
          min-w-0
          flex-col
          overflow-hidden
          lg:h-[calc(100dvh-16rem)]
          lg:min-h-[32rem]
          max-lg:h-[calc(100dvh-8rem)]
          max-lg:min-h-[40rem]
        "
        style={paletteWidth
          ? ({ "--calendar-palette-width": `${paletteWidth}px` } as unknown as React.CSSProperties)
          : undefined}
      >
        <div
          className="
            grid
            h-full
            min-w-0
            grid-cols-1
            lg:grid-cols-[var(--calendar-palette-width)_0.5rem_minmax(0,1fr)_0.5rem_var(--calendar-editor-width)]
            lg:grid-rows-[1fr]
          "
        >
          {/* Panel izquierdo - Calendarios y filtros */}
          <div className="order-1 lg:border-r lg:border-white/10">
            {sidebar}
          </div>

          {/* Separador paleta */}
          {isDraggingPalette ? (
            <CalendarPanelResizeHandle
              onResizeStart={handlePaletteResizeStart}
            />
          ) : null}

          {/* Canvas central - Vista de calendario */}
          <div className="order-3">
            {children}
          </div>

          {/* Separador editor */}
          {isDraggingEditor ? (
            <CalendarPanelResizeHandle
              onResizeStart={handleEditorResizeStart}
            />
          ) : null}

          {/* Panel derecho - Editor de evento/tarea (desktop) */}
          <div className="order-5 lg:border-l lg:border-white/10">
            {editor}
          </div>
        </div>
      </div>
    </div>
  );
}
