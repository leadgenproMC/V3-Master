"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

import type {
  StadisticsAnalysisResult,
  StadisticsFinding,
  StadisticsSignal,
} from "../types/stadistics-analysis.types";
import type { StadisticsReadModel } from "../types/stadistics-read-model.types";

interface StadisticsAnalysisProps {
  readModel: StadisticsReadModel | null;
}

interface AnalysisResponse {
  ok: true;
  analysis: StadisticsAnalysisResult;
}

interface StoredResult {
  from: string;
  to: string;
  analysis: StadisticsAnalysisResult | null;
}

const evidenceLabels: Record<string, string> = {
  "temporal.leadsCreated": "Leads creados (periodo)",
  "temporal.generationRuns": "Ejecuciones de generación (periodo)",
  "temporal.leadsGenerated": "Leads generados (periodo)",
  "temporal.campaignsCreated": "Campañas creadas (periodo)",
  "snapshots.leadsByStatus": "Leads por estado (actual)",
  "snapshots.leadsByQualification": "Leads por calificación (actual)",
  "snapshots.campaignsByStatus": "Campañas por estado (actual)",
  "snapshots.campaignsByChannel": "Campañas por canal (actual)",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isEvidenceKeys(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((key) => typeof key === "string" && key.length > 0)
  );
}

function isStadisticsItem(
  value: unknown
): value is StadisticsFinding | StadisticsSignal {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.trim().length > 0 &&
    typeof value.statement === "string" &&
    value.statement.trim().length > 0 &&
    isEvidenceKeys(value.evidence_keys)
  );
}

function isStadisticsAnalysisResult(
  value: unknown
): value is StadisticsAnalysisResult {
  return (
    isRecord(value) &&
    typeof value.summary === "string" &&
    Array.isArray(value.findings) &&
    value.findings.every(isStadisticsItem) &&
    Array.isArray(value.signals) &&
    value.signals.every(isStadisticsItem)
  );
}

function isAnalysisResponse(value: unknown): value is AnalysisResponse {
  return (
    isRecord(value) &&
    value.ok === true &&
    isStadisticsAnalysisResult(value.analysis)
  );
}

function EvidenceList({ evidenceKeys }: { evidenceKeys: string[] }) {
  return (
    <p className="mt-1 text-[10px] text-white/35">
      Evidencia:{" "}
      {evidenceKeys.map((key) => evidenceLabels[key] ?? key).join(", ")}
    </p>
  );
}

export default function StadisticsAnalysis({
  readModel,
}: StadisticsAnalysisProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [storedResult, setStoredResult] = useState<StoredResult | null>(null);

  const currentResult =
    storedResult &&
    readModel &&
    storedResult.from === readModel.period.from &&
    storedResult.to === readModel.period.to
      ? storedResult
      : null;
  const analysis = currentResult ? currentResult.analysis : null;
  const hasError = currentResult !== null && currentResult.analysis === null;

  async function handleAnalyze() {
    if (!readModel || isAnalyzing) {
      return;
    }

    const { from, to } = readModel.period;
    setIsAnalyzing(true);

    try {
      const response = await fetch("/api/stadistics/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, to }),
      });
      const payload: unknown = await response.json();

      if (!response.ok || !isAnalysisResponse(payload)) {
        throw new Error("STADISTICS_ANALYSIS_FAILED");
      }

      setStoredResult({ from, to, analysis: payload.analysis });
    } catch {
      setStoredResult({ from, to, analysis: null });
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <section
      aria-labelledby="stadistics-analysis-heading"
      className="border-t border-white/10 pt-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
            Interpretación
          </p>
          <h2
            id="stadistics-analysis-heading"
            className="mt-1 text-lg font-semibold text-white"
          >
            Análisis con IA
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-white/45">
            El análisis usa únicamente las métricas temporales del periodo
            seleccionado y los snapshots actuales, y enlaza cada hallazgo con
            evidencia disponible.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleAnalyze()}
          disabled={isAnalyzing || !readModel}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#6000CF]/35 bg-[#6000CF]/10 px-3 text-xs font-medium text-white/85 transition hover:bg-[#6000CF]/20 disabled:cursor-wait disabled:opacity-50"
        >
          <Sparkles size={14} />
          {isAnalyzing ? "Analizando..." : "Analizar con IA"}
        </button>
      </div>

      {hasError ? (
        <p role="alert" className="mt-3 text-sm text-red-300">
          No se pudo generar el análisis. Inténtalo de nuevo.
        </p>
      ) : null}

      {analysis ? (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-white">Resumen</h3>
            <p className="mt-2 text-sm leading-6 text-white/65">
              {analysis.summary}
            </p>
            <div className="mt-4 space-y-3">
              {analysis.findings.map((finding, index) => (
                <article
                  key={`${finding.id}-${index}`}
                  className="border-l border-sky-400/50 pl-3"
                >
                  <h4 className="text-xs font-semibold text-white/80">
                    {finding.statement}
                  </h4>
                  <EvidenceList evidenceKeys={finding.evidence_keys} />
                </article>
              ))}
            </div>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-white">Señales</h3>
            <div className="mt-3 space-y-3">
              {analysis.signals.length > 0 ? (
                analysis.signals.map((signal, index) => (
                  <article
                    key={`${signal.id}-${index}`}
                    className="border-l border-emerald-400/50 pl-3"
                  >
                    <h4 className="text-xs font-semibold text-white/80">
                      {signal.statement}
                    </h4>
                    <EvidenceList evidenceKeys={signal.evidence_keys} />
                  </article>
                ))
              ) : (
                <p className="text-xs text-white/45">
                  No hay señales respaldadas por los datos actuales.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

