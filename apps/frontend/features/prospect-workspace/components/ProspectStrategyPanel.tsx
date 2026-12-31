"use client";

import { useState } from "react";

import type {
  StrategyOption,
  StrategyResult,
  SelectedStrategyOption,
} from "@/features/strategy-ai/contracts/strategy-ai.contract";

interface ProspectStrategyPanelProps {
  workspaceId: string;
  prospectWorkspaceId: string;
  locale: string;
  onStrategySelected: (selection: {
    strategyResultId: string;
    strategyOptionId: string;
    prospectWorkspaceId: string;
    workspaceId: string;
  }) => void;
}

const channelLabels: Record<StrategyOption["channel"], string> = {
  email: "Email",
  whatsapp: "WhatsApp",
  social: "Redes Sociales",
};

export default function ProspectStrategyPanel({
  workspaceId,
  prospectWorkspaceId,
  locale,
  onStrategySelected,
}: ProspectStrategyPanelProps) {

  const [strategyResult, setStrategyResult] =
    useState<StrategyResult | null>(null);

  const [selectedStrategyOptionId, setSelectedStrategyOptionId] =
    useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerateStrategy() {
    setIsGenerating(true);
    setError(null);
    setSelectedStrategyOptionId(null);

    try {
      const response = await fetch("/api/strategy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          workspaceId,
          prospectWorkspaceId,
        }),
      });

      const result =
        await response.json();

      if (
        !response.ok ||
        !result.ok ||
        !result.strategyResult
      ) {
        throw new Error(
          result.error ?? "No se pudo generar la estrategia.",
        );
      }

      setStrategyResult(
        result.strategyResult as StrategyResult
      );
    } catch (generationError) {
      setError(
        generationError instanceof Error
          ? generationError.message
          : "No se pudo generar la estrategia.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSelectStrategy(optionId: string) {
    if (
      !strategyResult ||
      isSelecting
    ) {
      return;
    }

    setIsSelecting(true);
    setError(null);
    setSelectedStrategyOptionId(optionId);

    try {
      const response = await fetch(
        `/api/strategy/${strategyResult.id}/select`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            strategyOptionId: optionId,
          }),
        }
      );

      const result =
        await response.json();

      if (
        !response.ok ||
        !result.ok ||
        !result.selection
      ) {
        throw new Error(
          result.error ?? "No se pudo seleccionar la estrategia.",
        );
      }

      const selection =
        result.selection as SelectedStrategyOption;

      onStrategySelected({
        strategyResultId: selection.strategyResultId,
        strategyOptionId: selection.strategyOptionId,
        prospectWorkspaceId,
        workspaceId,
      });
    } catch (selectionError) {
      setSelectedStrategyOptionId(null);

      setError(
        selectionError instanceof Error
          ? selectionError.message
          : "No se pudo seleccionar la estrategia.",
      );
    } finally {
      setIsSelecting(false);
    }
  }

  return (
    <div className="mt-5">
      {!strategyResult ? (
        <button
          type="button"
          onClick={handleGenerateStrategy}
          disabled={isGenerating}
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white transition hover:border-white/20 hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating
            ? "Analizando estrategia..."
            : "Definir estrategia"}
        </button>
      ) : (
        <div className="space-y-4">
          {strategyResult.options.map((option) => {
            const isSelected =
              selectedStrategyOptionId === option.id;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() =>
                  handleSelectStrategy(option.id)
                }
                disabled={isSelecting}
                className={`block w-full rounded-2xl border p-5 text-left transition ${
                  isSelected
                    ? "border-white/30 bg-white/[0.07]"
                    : "border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs uppercase tracking-[0.14em] text-white/40">
                    {channelLabels[option.channel]}
                  </span>

                  {isSelected ? (
                    <span className="text-xs text-white/55">
                      Seleccionada
                    </span>
                  ) : null}
                </div>

                <p className="mt-3 text-sm font-medium text-white">
                  {option.objective}
                </p>

                <p className="mt-2 text-sm leading-6 text-white/50">
                  {option.rationale}
                </p>

                <p className="mt-4 text-xs leading-5 text-white/35">
                  Propuesta de valor: {option.valueProposition}
                </p>

                <p className="mt-2 text-xs leading-5 text-white/35">
                  Siguiente paso: {option.proposedNextAction}
                </p>
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleGenerateStrategy}
            disabled={isGenerating || isSelecting}
            className="text-xs text-white/40 transition hover:text-white/70 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating
              ? "Generando..."
              : "Generar otra estrategia"}
          </button>
        </div>
      )}

      {error ? (
        <p className="mt-4 text-xs leading-5 text-red-300/80">
          {error}
        </p>
      ) : null}
    </div>
  );
}
