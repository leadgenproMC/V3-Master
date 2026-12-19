"use client";

import Link from "next/link";
import { ArrowLeft, ChevronRight, FileText, Clock, Trash2 } from "lucide-react";

import type { MarketConversation } from "@/features/markets/contracts/conversation.schema";

interface ConversationsListProps {
  conversations: MarketConversation[];
  onSelect: (conversation: MarketConversation) => void;
  onDelete?: (conversation: MarketConversation) => void;
}

export default function ConversationsList({
  conversations,
  onSelect,
  onDelete,
}: ConversationsListProps) {
  if (!conversations.length) {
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
          No hay conversaciones
        </h3>
        <p className="mt-2 text-sm text-white/50">
          Inicia una conversación para consultar sobre tus mercados con IA.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {conversations.map((conversation) => (
        <div
          key={conversation.id}
          className="
            group
            rounded-xl
            border
            border-white/10
            bg-white/[0.025]
            p-3
            cursor-pointer
            transition
            hover:border-[#6000fc]/50
            hover:bg-white/[0.05]
          "
          onClick={() => onSelect(conversation)}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-white truncate">
                {conversation.title}
              </h3>
              <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500">
                <Clock size={12} />
                <span>
                  {new Date(conversation.updated_at).toLocaleDateString()}
                </span>
              </div>
            </div>
            <ChevronRight size={14} className="text-zinc-500 shrink-0" />
          </div>
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(conversation);
              }}
              className="
                absolute
                right-2
                top-2
                opacity-0
                group-hover:opacity-100
                transition-opacity
                flex
                h-7
                w-7
                items-center
                justify-center
                rounded
                border
                border-white/10
                text-zinc-500
                hover:bg-rose-500/10
                hover:text-rose-400
              "
              aria-label="Eliminar conversación"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
