"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, FileText } from "lucide-react";

import ConversationsList from "@/features/markets/components/ConversationsList";
import MarketChat from "@/features/markets/components/MarketChat";
import type { MarketConversation } from "@/features/markets/contracts/conversation.schema";
import type { MarketChatMessage } from "@/features/markets/components/MarketChat";

interface MarketChatPageProps {
  workspaceId: string;
  userId: string;
}

export default function MarketChatPage({
  workspaceId,
  userId,
}: MarketChatPageProps) {
  const [conversations, setConversations] = useState<MarketConversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<
    string | null
  >(null);
  const [messages, setMessages] = useState<MarketChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [openSidebar, setOpenSidebar] = useState(true);

  useEffect(() => {
    loadConversations();
  }, [workspaceId]);

  async function loadConversations() {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/markets/conversations?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudieron cargar las conversaciones.");
      }

      const data = await response.json();
      setConversations(data.conversations ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function loadMessages(conversationId: string) {
    try {
      const response = await fetch(
        `/api/markets/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudieron cargar los mensajes.");
      }

      const data = await response.json();
      setMessages(data.messages ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    }
  }

  function handleSelectConversation(conversation: MarketConversation) {
    setSelectedConversationId(conversation.id);
    setOpenSidebar(false);
    loadMessages(conversation.id);
  }

  async function handleCreateConversation() {
    try {
      const response = await fetch("/api/markets/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          workspace_id: workspaceId,
          user_id: userId,
          title: "Nueva conversación",
        }),
      });

      if (!response.ok) {
        throw new Error("No se pudo crear la conversación.");
      }

      const data = await response.json();
      const newConversation = data.conversation;
      setConversations((current) => [newConversation, ...current]);
      setSelectedConversationId(newConversation.id);
      setOpenSidebar(false);
      setMessages([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    }
  }

  async function handleDeleteConversation(conversation: MarketConversation) {
    if (
      !window.confirm(
        `¿Eliminar la conversación "${conversation.title}"?`
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/markets/conversations/${encodeURIComponent(conversation.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudo eliminar la conversación.");
      }

      setConversations((current) =>
        current.filter((c) => c.id !== conversation.id)
      );
      if (selectedConversationId === conversation.id) {
        setSelectedConversationId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    }
  }

  const selectedConversation = conversations.find(
    (c) => c.id === selectedConversationId
  );

  return (
    <div className="min-h-full text-white">
      <div className="mx-auto w-full max-w-7xl space-y-6 pb-10">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href={`/es/workspace/${workspaceId}/markets`}
              className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
            >
              <ArrowLeft size={15} />
              Volver a Mercados
            </Link>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              IA Conversacional
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
              Consulta sobre tus investigaciones de mercado usando lenguaje
              natural. La IA puede investigar, responder y profundizar sobre
              tus datos de mercado.
            </p>
          </div>
          <button
            onClick={handleCreateConversation}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6000fc] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7020ff]"
          >
            <Plus size={16} />
            Nueva conversación
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-sm text-rose-200">{error}</p>
          </div>
        )}

        <div className="
          grid
          grid-cols-1
          lg:grid-cols-[280px_minmax(0,1fr)]
          gap-6
          min-h-[600px]
        ">
          {/* Sidebar: lista de conversaciones */}
          <aside className="
            flex
            flex-col
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-white/[0.025]
            lg:flex
            hidden
          ">
            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Conversaciones
                </h2>
                <p className="text-[10px] text-zinc-500 uppercase tracking-wider">
                  Historial
                </p>
              </div>
              <button
                onClick={handleCreateConversation}
                className="
                  flex
                  items-center
                  gap-1.5
                  rounded-lg
                  border
                  border-white/10
                  px-2.5
                  py-1.5
                  text-xs
                  text-[#6000fc]
                  transition
                  hover:bg-[#6000fc]/[0.10]
                "
              >
                <Plus size={12} />
                Nueva
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <ConversationsList
                conversations={conversations}
                onSelect={handleSelectConversation}
                onDelete={handleDeleteConversation}
              />
            </div>
          </aside>

          {/* Área principal de chat */}
          <section className="
            flex
            min-h-0
            flex-col
            overflow-hidden
            lg:flex
          ">
            {selectedConversation ? (
              <MarketChat
                conversationId={selectedConversationId!}
                initialMessages={messages}
                workspaceId={workspaceId}
                userId={userId}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <FileText size={48} className="mb-4 text-white/10" />
                <h2 className="text-lg font-semibold text-white">
                  Selecciona una conversación
                </h2>
                <p className="mt-2 text-sm text-zinc-500">
                  Elige una conversación de la lista o crea una nueva para comenzar a chatear con la IA sobre tus mercados.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
