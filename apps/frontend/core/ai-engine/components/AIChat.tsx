"use client";

import { useState, useEffect, useRef } from "react";
import { Send, Loader2, X, Sparkles } from "lucide-react";

export interface AIChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface AIChatProps {
  workspaceId: string;
  capability: string;
  context?: Record<string, unknown>;
  title?: string;
  placeholder?: string;
  language?: string;
  emptyMessage?: string;
  sendingLabel?: string;
  sendLabel?: string;
  closeLabel?: string;
  onClose?: () => void;
  dismissible?: boolean;
}

function formatAssistantContent(result: unknown): string {
  if (typeof result === "string") {
    return result;
  }

  if (
    result &&
    typeof result === "object" &&
    "content" in result &&
    typeof result.content === "string"
  ) {
    return result.content;
  }

  if (result && typeof result === "object") {
    return JSON.stringify(result, null, 2) ?? String(result);
  }

  return result ? String(result) : "La IA no pudo generar una respuesta.";
}

export default function AIChat({
  workspaceId,
  capability,
  context = {},
  title = "Asistente IA",
  placeholder = "Escribe tu mensaje…",
  language = "es",
  emptyMessage = "Haz tu primera pregunta. La IA responderá manteniendo el contexto de la conversación.",
  sendingLabel = "Escribiendo…",
  sendLabel = "Enviar mensaje",
  closeLabel = "Cerrar chat",
  onClose,
  dismissible = true,
}: AIChatProps) {
  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  async function handleSend() {
    const value = input.trim();
    if (!value || isSending) return;

    const userMessage: AIChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: value,
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setError(null);
    setIsSending(true);

    const historyMessages = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const response = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          capability,
          question: value,
          context,
          language,
          messages: historyMessages,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data && typeof data === "object" && typeof data.error === "string"
            ? data.error
            : "No se pudo obtener respuesta de la IA."
        );
      }

      const result = data && typeof data === "object" ? data.result : null;
      const assistantContent = formatAssistantContent(result);

      setMessages((current) => [
        ...current,
        { id: `assistant-${Date.now()}`, role: "assistant", content: assistantContent },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/25">
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles size={16} strokeWidth={1.7} className="text-[#6000fc]" />
          <h2 className="text-sm font-semibold text-white">{title}</h2>
        </div>
        {dismissible && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={16} strokeWidth={1.7} />
          </button>
        )}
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
              {emptyMessage}
            </p>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className="flex items-start gap-3 animate-in fade-in zoom-in duration-200"
          >
            <div
              className={
                message.role === "user"
                  ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#6000fc] text-white"
                  : "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-zinc-400"
              }
            >
              {message.role === "user" ? <Send size={14} /> : <Sparkles size={14} strokeWidth={1.7} />}
            </div>

            <div
              className={
                message.role === "user"
                  ? "max-w-[85%] rounded-xl p-3 text-sm leading-6 ml-auto bg-[#6000fc] text-white"
                  : "max-w-[85%] rounded-xl p-3 text-sm leading-6 bg-white/[0.03] border border-white/10 text-zinc-300"
              }
            >
              {message.content}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-zinc-400">
              <Loader2 size={14} className="animate-spin" />
            </div>
            <div className="max-w-[85%] rounded-xl bg-white/[0.03] p-3 text-sm leading-6 text-zinc-300 animate-pulse">
              {sendingLabel}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="min-w-0 flex shrink-0 border-t border-white/10 p-3">
        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex min-w-0 items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={placeholder}
            disabled={isSending}
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#6000fc]/70 disabled:opacity-50"
          />
          <button
            type="submit"
            aria-label={sendLabel}
            disabled={isSending || !input.trim()}
            className="flex items-center justify-center rounded-xl bg-[#6000fc] px-4 py-3 text-white transition hover:bg-[#7020ff] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
