"use client";

import { useEffect, useState } from "react";
import { Send, Sparkles, Loader2 } from "lucide-react";

import type { ProspectAnalysisResult } from "@/core/ai-engine/contracts/prospect-analysis.contract";
import { analyzeWithAIEngine } from "@/core/ai-engine/client/ai-engine.client";

interface ProspectAIInteractionProps {
  workspaceId: string;
  prospectId: string;
  section:
    | "profile"
    | "situation"
    | "contactability"
    | "opportunity";
  prompts: string[];
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export default function ProspectAIInteraction({
  workspaceId,
  prospectId,
  section,
  prompts,
}: ProspectAIInteractionProps) {
  const [input, setInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  async function handleSubmit() {
    const message = input.trim();

    if (!message || isSubmitting) {
      return;
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: message,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setError(null);
    setIsSubmitting(true);

    try {
      const response =
        await analyzeWithAIEngine<ProspectAnalysisResult>({
          workspace_id: workspaceId,
          tenant_type: "b2b",
          owner_type: "organization",
          owner_id: workspaceId,
          capability: "prospect_analysis",
          question: message,
          context: {
            prospect_id: prospectId,
            section,
          },
          language: "es",
        });

      const aiResult = response.result;

      const assistantContent =
        aiResult.summary ||
        aiResult.findings
          .map((f) => f.statement)
          .join("\n") ||
        "La IA no pudo generar una respuesta para esta consulta.";

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: assistantContent,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo obtener respuesta de la IA."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="
        group/ai
        relative
        mt-5
        overflow-hidden
        rounded-xl
        border
        border-[#6000FF]/15
        bg-[#6000FF]/[0.035]
        px-4
        py-4
        transition-all
        duration-300
        hover:border-[#6000FF]/35
        hover:bg-[#6000FF]/[0.06]
      "
    >
      <span
        aria-hidden="true"
        className="
          pointer-events-none
          absolute
          inset-[-80%]
          rounded-full
          bg-[conic-gradient(from_0deg,transparent_0deg,transparent_285deg,rgba(96,0,255,0)_300deg,rgba(96,0,255,0.18)_330deg,rgba(96,0,255,0.55)_345deg,rgba(96,0,255,0)_360deg)]
          opacity-40
          animate-[spin_4s_linear_infinite]
          group-hover/ai:opacity-80
        "
      />

      <div className="relative z-10">
        <div className="flex items-start gap-3">
          <span
            className="
              flex
              h-7
              w-7
              shrink-0
              items-center
              justify-center
              rounded-full
              border
              border-[#6000FF]/20
              bg-[#6000FF]/10
            "
          >
            <Sparkles
              size={13}
              className="text-[#6000FF]"
            />
          </span>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/30">
              Asistente IA
            </p>
            <p
              aria-live="polite"
              className="mt-1 min-h-5 text-xs leading-5 text-white/60"
            >
              Pregunta sobre este prospecto y su estrategia de contacto.
            </p>
          </div>
        </div>

        {/* Historial de conversación */}
        <div className="mt-4 space-y-3 max-h-96 overflow-y-auto pr-2">
          {messages.length === 0 && (
            <p className="text-xs text-white/35 italic">
              No hay conversación todavía. Escribe tu primera pregunta.
            </p>
          )}
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.role === "user" ? "flex-row-reverse" : ""
              }`}
            >
              <div
                className={`max-w-[85%] rounded-lg p-3 text-sm leading-5 ${
                  msg.role === "user"
                    ? "bg-[#6000FF]/20 text-white border border-[#6000FF]/30"
                    : "bg-white/[0.02] text-white/80 border border-white/10"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {isSubmitting && (
            <div className="flex gap-3">
              <div className="flex w-[48px] h-[48px] items-center justify-center rounded-lg bg-[#6000FF]/10">
                <Loader2 size={16} className="text-[#6000FF] animate-spin" />
              </div>
            </div>
          )}
        </div>

        {error && (
          <p className="mt-2 text-xs leading-5 text-red-300/80">
            {error}
          </p>
        )}

        <div className="mt-4">
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey
              ) {
                event.preventDefault();
                void handleSubmit();
              }
            }}
            disabled={isSubmitting}
            placeholder="Escribe tu pregunta sobre este prospecto..."
            rows={2}
            className="
              w-full
              resize-none
              rounded-lg
              border
              border-white/[0.08]
              bg-black/10
              px-3
              py-2.5
              text-xs
              leading-5
              text-white
              outline-none
              placeholder:text-white/25
              transition
              focus:border-[#6000FF]/35
              focus:bg-black/15
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          />

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={!input.trim() || isSubmitting}
              className="
                inline-flex
                items-center
                gap-2
                rounded-lg
                border
                border-[#6000FF]/25
                bg-[#6000FF]/10
                px-3
                py-2
                text-xs
                font-medium
                text-white/65
                transition
                hover:border-[#6000FF]/45
                hover:bg-[#6000FF]/15
                hover:text-white
                disabled:cursor-not-allowed
                disabled:opacity-30
              "
            >
              {isSubmitting ? "Enviando..." : "Enviar"}

              <Send size={13} strokeWidth={1.7} />
            </button>
          </div>
        </div>

        {/* Prompts sugeridos */}
        {messages.length === 0 && prompts.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {prompts.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setInput(prompt);
                  void handleSubmit();
                }}
                disabled={isSubmitting}
                className="
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.02]
                  px-3
                  py-1.5
                  text-xs
                  text-white/50
                  transition
                  hover:border-white/20
                  hover:text-white
                  disabled:opacity-50
                "
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
