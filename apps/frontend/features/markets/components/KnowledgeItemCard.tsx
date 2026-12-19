"use client";

import {
  FileText,
  ShieldCheck,
  Lock,
  Globe,
  Clock,
} from "lucide-react";

import type { KnowledgeItem } from "@/features/markets/contracts/knowledge.schema";
import {
  libraryVisibilityLabels,
  libraryContentTypeLabels,
} from "@/features/markets/contracts/knowledge.schema";

interface KnowledgeItemCardProps {
  item: KnowledgeItem;
  highlight?: boolean;
}

export default function KnowledgeItemCard({
  item,
  highlight = false,
}: KnowledgeItemCardProps) {
  return (
    <div
      className={`
        rounded-xl
        border
        p-5
        transition-colors
        duration-200
        ${highlight
          ? "border-[#6000fc]/60 bg-[#6000fc]/[0.08]"
          : "border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
        }
      `}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
            Biblioteca de conocimiento
          </p>
          <h2 className="mt-1 text-lg font-semibold text-white truncate">
            {item.title}
          </h2>
          <p className="mt-1 text-sm text-zinc-400 truncate">
            {libraryContentTypeLabels[item.content_type as keyof typeof libraryContentTypeLabels] ?? item.content_type}
          </p>
        </div>
        <div className="flex items-center gap-1 text-xs">
          <FileText size={14} className="text-white/50" />
          <span className="text-zinc-500">
            v{item.version}
          </span>
        </div>
      </div>

      {item.description && (
        <div className="mb-4">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
            Descripción
          </p>
          <p className="text-sm leading-6 text-white/80 whitespace-pre-wrap">
            {item.description}
          </p>
        </div>
      )}

      <div className="mb-4">
        <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
          Contenido
        </p>
        <div className="
          rounded-lg
          border
          border-white/10
          bg-black/25
          p-4
          text-xs
          text-zinc-300
          font-mono
          overflow-x-auto
          whitespace-pre-wrap
          max-h-[200px]
          overflow-y-auto
        ">
          {JSON.stringify(item.content, null, 2) || "{}"}
        </div>
      </div>

      {item.tags.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1">
          {item.tags.map((tag) => (
            <span
              key={tag}
              className="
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
              "
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
        <span className="
          inline-flex
          items-center
          gap-1
        ">
          {item.visibility === "private" ? (
            <Lock size={12} />
          ) : item.visibility === "workspace" ? (
            <ShieldCheck size={12} />
          ) : (
            <Globe size={12} />
          )}
          {libraryVisibilityLabels[item.visibility as keyof typeof libraryVisibilityLabels] ?? item.visibility}
        </span>
        <span className="w-px bg-white/10" />
        <Clock size={12} />
        <span>
          {new Date(item.created_at).toLocaleDateString()}
        </span>
        {item.is_master && (
          <>
            <span className="w-px bg-white/10" />
            <span className="text-emerald-300">Maestro</span>
          </>
        )}
      </div>
    </div>
  );
}
