"use client";

import { Sparkles, X } from "lucide-react";
import type { DiscoveryAnalysisResult } from "@/core/ai-engine/contracts/discovery-analysis.contract";
import {
  validateDiscoveryAnalysisResult,
} from "@/core/ai-engine/contracts/discovery-analysis.contract";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

interface LeadGeneratorAIPanelProps {
  workspaceId: string;
  prospectId?: string;
  onClose: () => void;
  responsiveSheet?: boolean;
  sheetHeight?: number;
  onSheetHeightChange?: (height: number) => void;
  onSheetDragStart?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onSheetDragMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onSheetDragEnd?: () => void;
  dictionary: Record<string, any>;
}

type ConversationMessage =
  | {
      id: string;
      role: "user";
      content: string;
    }
  | {
      id: string;
      role: "assistant";
      analysis: DiscoveryAnalysisResult;
    };

const MIN_SHEET_HEIGHT = 20;
const MAX_SHEET_HEIGHT = 90;

export default function LeadGeneratorAIPanel({
  workspaceId,
  prospectId,
  onClose,
  responsiveSheet = false,
  sheetHeight = 50,
  onSheetHeightChange,
  onSheetDragStart,
  onSheetDragMove,
  onSheetDragEnd,
  dictionary,
}: LeadGeneratorAIPanelProps) {
  const [dragging, setDragging] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [history, setHistory] = useState<Array<{ role: string; content: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dragStartRef = useRef<{
    pointerY: number;
    height: number;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, loading]);

  async function handleAnalyze() {
    const value = question.trim();

    if (!value || loading) {
      return;
    }

    const userMessage: ConversationMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: value,
    };

    const updatedHistory = [...history, { role: "user", content: value }];

    setMessages((current) => [...current, userMessage]);
    setHistory(updatedHistory);
    setQuestion("");
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          capability: "discovery_analysis",
          question: value,
          prospectId,
          messages: history,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data &&
            typeof data === "object" &&
            typeof data.error === "string"
            ? data.error
            : "No se pudo analizar la solicitud."
        );
      }

      const result = data && typeof data === "object" ? data.result : null;

      if (!result) {
        throw new Error("No se pudo analizar la solicitud.");
      }

      let analysis: DiscoveryAnalysisResult;
      try {
        analysis = validateDiscoveryAnalysisResult(result);
      } catch {
        throw new Error("AI_DISCOVERY_ANALYSIS_INVALID_RESPONSE");
      }

      const assistantMessage: ConversationMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        analysis: analysis,
      };

      const assistantContent = analysis.interpretation || JSON.stringify(analysis);

      setMessages((current) => [...current, assistantMessage]);
      setHistory((current) => [...current, { role: "assistant", content: assistantContent }]);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo analizar la solicitud."
      );
    } finally {
      setLoading(false);
    }
  }

  function handlePointerDown(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    if (!responsiveSheet || !onSheetHeightChange) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    dragStartRef.current = {
      pointerY: event.clientY,
      height: sheetHeight,
    };

    setDragging(true);
  }

  function handlePointerMove(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    if (
      !responsiveSheet ||
      !onSheetHeightChange ||
      !dragStartRef.current
    ) {
      return;
    }

    const viewportHeight = window.innerHeight;

    if (viewportHeight <= 0) {
      return;
    }

    const deltaY = event.clientY - dragStartRef.current.pointerY;
    const deltaVh = (deltaY / viewportHeight) * 100;

    const nextHeight = Math.min(
      MAX_SHEET_HEIGHT,
      Math.max(
        MIN_SHEET_HEIGHT,
        dragStartRef.current.height - deltaVh,
      ),
    );

    onSheetHeightChange(nextHeight);
  }

  function handlePointerUp(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    if (!responsiveSheet) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragStartRef.current = null;
    setDragging(false);
  }

  return (
    <aside
      className={`
        flex
        h-full
        min-h-0
        flex-col
        bg-[#030011]
        ${dragging ? "select-none" : ""}
      `}
    >
      {responsiveSheet && (
        <div
          role="separator"
          aria-label="Redimensionar AI Assistant"
          aria-orientation="horizontal"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="
            flex
            h-7
            shrink-0
            cursor-ns-resize
            touch-none
            items-center
            justify-center
            border-b
            border-white/10
          "
        >
          <span
            className="
              h-1
              w-12
              rounded-full
              bg-white/20
              transition-colors
              hover:bg-white/30
            "
          />
        </div>
      )}

      <div
        className="
          flex
          shrink-0
          items-center
          justify-between
          border-b
          border-white/10
          px-4
          py-3
        "
        onPointerDown={onSheetDragStart}
        onPointerMove={onSheetDragMove}
        onPointerUp={onSheetDragEnd}
        onPointerCancel={onSheetDragEnd}
      >
          <div className="flex items-center gap-2">
          <Sparkles
            size={15}
            strokeWidth={1.7}
            className="text-zinc-400"
          />

          <span className="text-sm font-medium text-white">
            {dictionary.panelTitle}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={dictionary.trigger}
          className="
            rounded-lg
            p-1.5
            text-zinc-500
            transition-colors
            hover:bg-white/[0.05]
            hover:text-zinc-300
          "
        >
          <X size={16} strokeWidth={1.7} />
        </button>
      </div>

      <div className="min-h-0 flex-1">
        <div className="flex h-full min-h-0 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5">
            <div className="space-y-4">
              <p className="text-sm text-zinc-500">
                conversación
              </p>

              <div
                className="
                  rounded-xl
                  border
                  border-white/10
                  bg-white/[0.025]
                  px-4
                  py-3
                "
              >
                <p className="text-sm leading-6 text-zinc-300">
                  IA: Estoy preparada para ayudarte con los leads
                  de este espacio.
                </p>
              </div>

              {messages.map((message) => {
                if (message.role === "user") {
                  return (
                    <div
                      key={message.id}
                      className="
                        rounded-xl
                        border
                        border-white/10
                        bg-white/[0.025]
                        px-4
                        py-3
                      "
                    >
                      <p className="text-sm leading-6 text-zinc-300">
                        {message.content}
                      </p>
                    </div>
                  );
                }

                const analysis = message.analysis;

                return (
                  <div
                    key={message.id}
                    className="space-y-3"
                  >
                    <div
                      className="
                        rounded-xl
                        border
                        border-white/10
                        bg-white/[0.025]
                        px-4
                        py-3
                      "
                    >
                      <p className="text-sm leading-6 text-zinc-300">
                        {analysis.interpretation}
                      </p>
                    </div>

                    {Object.entries(
                      analysis.proposed_specification.criteria
                    ).length > 0 && (
                      <div className="space-y-1">
                        {Object.entries(
                          analysis.proposed_specification.criteria
                        ).map(([key, value]) => (
                          <p
                            key={key}
                            className="text-xs text-zinc-400"
                          >
                            <span className="text-zinc-500">
                              {key}:
                            </span>{" "}
                            {value}
                          </p>
                        ))}
                      </div>
                    )}

                    {analysis.signals.map((signal) => (
                      <p
                        key={signal.id}
                        className="text-xs text-zinc-400"
                      >
                        {signal.value}
                      </p>
                    ))}

                    {analysis.missing_information.map(
                      (item, index) => (
                        <p
                          key={`missing-${message.id}-${index}`}
                          className="text-xs text-zinc-500"
                        >
                          Falta información: {item}
                        </p>
                      ),
                    )}

                    {analysis.questions.map((item, index) => (
                      <p
                        key={`question-${message.id}-${index}`}
                        className="text-xs text-zinc-500"
                      >
                        Pregunta: {item}
                      </p>
                    ))}

                    {analysis.assumptions.length > 0 && (
                      <div className="space-y-1">
                        {analysis.assumptions.map((item, index) => (
                          <p
                            key={`assumption-${message.id}-${index}`}
                            className="text-xs text-zinc-500"
                          >
                            Suposición: {item}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {loading && (
                <div
                  className="
                    rounded-xl
                    border
                    border-white/10
                    bg-white/[0.025]
                    px-4
                    py-3
                  "
                >
                  <p className="text-sm leading-6 text-zinc-500">
                    IA: Analizando...
                  </p>
                </div>
              )}

              {error && (
                <p className="text-xs text-zinc-500">
                  {error}
                </p>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          <div
            className="
              shrink-0
              border-t
              border-white/10
              p-3
            "
          >
            <div
              className="
                flex
                items-center
                gap-2
                rounded-xl
                border
                border-white/10
                bg-white/[0.025]
                px-3
                py-2
              "
            >
              <input
                type="text"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void handleAnalyze();
                  }
                }}
                placeholder={dictionary.placeholder}
                className="
                  min-w-0
                  flex-1
                  bg-transparent
                  text-sm
                  text-white
                  outline-none
                  placeholder:text-zinc-600
                "
              />

              <button
                type="button"
                aria-label="Enviar mensaje"
                onClick={() => void handleAnalyze()}
                disabled={loading || !question.trim()}
                className="
                  flex
                  h-8
                  shrink-0
                  items-center
                  justify-center
                  rounded-lg
                  bg-white/[0.06]
                  px-3
                  text-xs
                  text-zinc-300
                  transition-colors
                  hover:bg-white/[0.1]
                  disabled:cursor-not-allowed
                  disabled:text-zinc-600
                "
              >
                {loading ? dictionary.button : dictionary.button}
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
