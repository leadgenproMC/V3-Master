"use client";

import { useState } from "react";
import { ArrowLeft, Send, Loader2, FileText, Clock } from "lucide-react";

export interface MarketChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: Array<{
    source_url: string;
    title: string;
    excerpt: string;
  }>;
  created_at: string;
}

interface MarketChatProps {
  conversationId: string;
  initialMessages: MarketChatMessage[];
  workspaceId: string;
  userId: string;
}

export default function MarketChat({
  conversationId,
  initialMessages,
  workspaceId,
  userId,
}: MarketChatProps) {
  const [messages, setMessages] = useState<MarketChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    setError("");
    setIsSending(true);

    const userMessage: MarketChatMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: input.trim(),
      sources: [],
      created_at: new Date().toISOString(),
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");

    try {
      const response = await fetch(
        `/api/markets/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question: input.trim(),
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Error enviando pregunta");
      }

      const result = await response.json();

      setMessages((current) =>
        current.map((m) =>
          m.id === userMessage.id
            ? { ...m, id: result.userMessage.id }
            : m
        )
      );

      setMessages((current) => [
        ...current,
        {
          ...result.assistantMessage,
          sources: result.assistantMessage.sources ?? [],
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="
      flex
      h-full
      min-h-0
      flex-col
      overflow-hidden
      rounded-xl
      border
      border-white/10
      bg-black/25
    ">
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <FileText size={16} className="text-[#6000fc]" />
          <h2 className="text-sm font-semibold text-white">
            IA Conversacional - Mercados
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {}}
          className="
            flex
            items-center
            gap-2
            rounded-lg
            border
            border-white/10
            px-3
            py-1.5
            text-xs
            text-zinc-500
            transition
            hover:bg-white/5
            hover:text-white
          "
        >
          <Clock size={12} />
          Nueva conversación
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
            <p className="text-sm text-rose-200">{error}</p>
          </div>
        )}

        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm text-zinc-500">
              Haz una pregunta sobre tus investigaciones de mercado.
            </p>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className="
              flex
              items-start
              gap-3
              animate-in
              fade-in
              zoom-in
              duration-200
            "
          >
            <div
              className={
                message.role === "user"
                  ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#6000fc] text-white"
                  : "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-zinc-400"
              }
            >
              {message.role === "user" ? (
                <Send size={14} />
              ) : (
                <FileText size={14} />
              )}
            </div>

            <div
              className={
                message.role === "user"
                  ? "max-w-[85%] rounded-xl p-3 text-sm leading-6 ml-auto bg-[#6000fc] text-white"
                  : "max-w-[85%] rounded-xl p-3 text-sm leading-6 bg-white/[0.03] border border-white/10 text-zinc-300"
              }
            >
              {message.content}

              {message.role === "assistant" && message.sources.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/10">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2">
                    Fuentes
                  </p>
                  <div className="space-y-1">
                    {message.sources.map((source, idx) => (
                      <a
                        key={idx}
                        href={source.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="
                          block
                          rounded
                          border
                          border-white/10
                          p-2
                          text-sm
                          text-violet-200
                          transition
                          hover:bg-white/5
                        "
                      >
                        <div className="font-medium truncate">
                          {source.title}
                        </div>
                        <span className="mt-0.5 block text-xs text-white/40 break-all">
                          {source.source_url}
                        </span>
                        {source.excerpt && (
                          <span className="mt-1 block text-xs leading-5 text-white/55">
                            {source.excerpt}
                          </span>
                        )}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="flex items-start gap-3">
            <div className="
              flex
              h-8
              w-8
              shrink-0
              items-center
              justify-center
              rounded-full
              bg-white/[0.05]
              text-zinc-400
            ">
              <Loader2 size={14} className="animate-spin" />
            </div>
            <div className="
              max-w-[85%]
              rounded-xl
              bg-white/[0.03]
              p-3
              text-sm
              leading-6
              text-zinc-300
              animate-pulse
            ">
              Escribiendo…
            </div>
          </div>
        )}
      </div>

      <div className="flex shrink-0 border-t border-white/10 p-3">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pregunta sobre tus mercados…"
            disabled={isSending}
            className="
              flex-1
              rounded-xl
              border
              border-white/10
              bg-black/25
              px-4
              py-3
              text-sm
              text-white
              outline-none
              transition
              placeholder:text-white/25
              focus:border-[#6000fc]/70
              disabled:opacity-50
            "
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="
              flex
              items-center
              justify-center
              rounded-xl
              bg-[#6000fc]
              px-4
              py-3
              text-white
              transition
              hover:bg-[#7020ff]
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
