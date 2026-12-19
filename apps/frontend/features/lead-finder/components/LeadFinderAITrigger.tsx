"use client";

import { Sparkles } from "lucide-react";

interface LeadFinderAITriggerProps {
  open: boolean;
  onClick: () => void;
}

export default function LeadFinderAITrigger({
  open,
  onClick,
}: LeadFinderAITriggerProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={open ? "Cerrar AI Lead Finder" : "Abrir AI Lead Finder"}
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
      <Sparkles
        size={15}
        strokeWidth={1.7}
        className="text-zinc-400"
      />

      <span>IA</span>
    </button>
  );
}
