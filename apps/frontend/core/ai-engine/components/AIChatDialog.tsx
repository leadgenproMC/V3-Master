"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

import AIChat from "./AIChat";

interface AIChatDialogProps {
  workspaceId: string;
  capability: string;
  title?: string;
  placeholder?: string;
  language?: string;
  onClose?: () => void;
  dictionary?: Record<string, any>;
}

export default function AIChatDialog({
  workspaceId,
  capability,
  title = "Asistente IA",
  placeholder = "Escribe tu mensaje…",
  language = "es",
  dictionary,
}: AIChatDialogProps) {
  const [open, setOpen] = useState(false);

  const triggerLabel =
    dictionary?.trigger ?? "Abrir asistente IA";
  const panelTitle = dictionary?.panelTitle ?? title;
  const inputPlaceholder = dictionary?.placeholder ?? placeholder;
  const buttonLabel = dictionary?.button ?? "Enviar";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-label={triggerLabel}
        className="
          inline-flex
          items-center
          gap-2
          rounded-lg
          border
          border-white/10
          bg-white/[0.025]
          px-3
          py-2
          text-sm
          font-medium
          text-white
          transition-all
          duration-200
          hover:border-white/20
          hover:bg-white/[0.05]
        "
      >
        <Sparkles size={15} strokeWidth={1.7} className="text-zinc-400" />
        <span>AI</span>
      </button>

      {open && (
        <div
          className="
            fixed
            inset-0
            z-50
            flex
            items-center
            justify-center
            bg-black/60
          "
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            className="
              relative
              w-full
              max-w-2xl
              h-[85vh]
              flex
              flex-col
              overflow-hidden
              rounded-xl
              border
              border-white/10
              bg-[#030011]
            "
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles size={16} strokeWidth={1.7} className="text-[#6000fc]" />
                <h2 className="text-sm font-semibold text-white">{panelTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar chat"
                className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/5 hover:text-white"
              >
                <span className="sr-only">Cerrar</span>
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <AIChat
              workspaceId={workspaceId}
              capability={capability}
              title={panelTitle}
              placeholder={inputPlaceholder}
              language={language}
              onClose={() => setOpen(false)}
              dismissible={false}
            />
          </div>
        </div>
      )}
    </div>
  );
}
