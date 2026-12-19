"use client";

import Link from "next/link";
import {
  ChevronRight,
  Trash2,
  Edit3,
  FileText,
  ShieldCheck,
  Target,
  Users,
  Clock,
  Lock,
  Globe,
} from "lucide-react";

import type { KnowledgeItem } from "@/features/markets/contracts/knowledge.schema";
import {
  libraryVisibilityLabels,
  libraryContentTypeLabels,
} from "@/features/markets/contracts/knowledge.schema";

interface KnowledgeLibraryListProps {
  items: KnowledgeItem[];
  onItemSelect?: (item: KnowledgeItem) => void;
  onDelete?: (item: KnowledgeItem) => void;
}

const visibilityIcons: Record<string, typeof Lock> = {
  private: Lock,
  workspace: ShieldCheck,
  master: Globe,
};

export default function KnowledgeLibraryList({
  items,
  onItemSelect,
  onDelete,
}: KnowledgeLibraryListProps) {
  if (!items.length) {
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
        <FileText size={32} className="mx-auto text-white/20" />
        <h3 className="mt-4 text-sm font-semibold text-white">
          Biblioteca vacía
        </h3>
        <p className="mt-2 text-sm text-white/50">
          Guarda investigaciones, fichas de competidores, informes y notas
          para reutilizarlas en el futuro.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div
          key={item.id}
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
                {item.title}
              </h3>
              <p className="mt-1 text-xs text-zinc-400 truncate">
                {item.description ?? "Sin descripción"}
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
                  {libraryContentTypeLabels[item.content_type as keyof typeof libraryContentTypeLabels] ?? item.content_type}
                </span>
                <span
                  className={
                    item.visibility === "private"
                      ? "inline-flex items-center gap-1 rounded border border-white/10 px-2 py-0.5 text-[10px] border-white/10 text-zinc-400"
                      : item.visibility === "workspace"
                        ? "inline-flex items-center gap-1 rounded border border-[#6000fc]/30 bg-[#6000fc]/[0.10] px-2 py-0.5 text-[10px] text-[#6000fc]"
                        : "inline-flex items-center gap-1 rounded border border-emerald-300/20 bg-emerald-300/5 px-2 py-0.5 text-[10px] text-emerald-300"
                  }
                >
                  {libraryVisibilityLabels[item.visibility as keyof typeof libraryVisibilityLabels] ?? item.visibility}
                </span>
                {item.tags.length > 0 && (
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
                    {item.tags.slice(0, 2).join(", ")}
                    {item.tags.length > 2 && `+${item.tags.length - 2}`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onItemSelect?.(item);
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
              {!item.is_master && onDelete && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item);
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

          <div className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
            <span>
              v{item.version}
            </span>
            <span className="w-px bg-white/10" />
            <span>
              {new Date(item.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
