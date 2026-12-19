"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, MapPin } from "lucide-react";

import GeoAnalysisForm from "@/features/markets/components/GeoAnalysisForm";
import GeoAnalysisList from "@/features/markets/components/GeoAnalysisList";
import type { MarketGeoAnalysis } from "@/features/markets/contracts/geo-scenario.schema";

interface GeoPageProps {
  workspaceId: string;
  userId: string;
}

export default function GeoPage({
  workspaceId,
  userId,
}: GeoPageProps) {
  const [analyses, setAnalyses] = useState<MarketGeoAnalysis[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [openForm, setOpenForm] = useState(false);

  useEffect(() => {
    loadAnalyses();
  }, [workspaceId]);

  async function loadAnalyses() {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/markets/geo-analysis?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudieron cargar los análisis geográficos.");
      }

      const data = await response.json();
      setAnalyses(data.analyses ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete(analysis: MarketGeoAnalysis) {
    if (
      !window.confirm(
        `¿Eliminar el análisis de "${analysis.country}"?`
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/markets/geo-analysis/${encodeURIComponent(analysis.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudo eliminar el análisis.");
      }

      setAnalyses((current) =>
        current.filter((a) => a.id !== analysis.id)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    }
  }

  function handleSave(saved: any) {
    setAnalyses((current) => [saved, ...current]);
    setOpenForm(false);
  }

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
              Inteligencia geográfica
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
              Analiza mercados por país, región y ciudad. Identifica demanda,
              competidores, barreras de entrada y potencial de expansión.
            </p>
          </div>
          <button
            onClick={() => setOpenForm(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6000fc] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7020ff]"
          >
            <MapPin size={16} />
            Nuevo análisis
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-sm text-rose-200">{error}</p>
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-6">
          {isLoading ? (
            <p className="text-sm text-zinc-400 italic">
              Cargando análisis geográficos…
            </p>
          ) : (
            <GeoAnalysisList
              analyses={analyses}
              onDelete={handleDelete}
            />
          )}
        </div>

        {openForm && (
          <GeoAnalysisForm
            workspaceId={workspaceId}
            userId={userId}
            onSave={handleSave}
            onClose={() => setOpenForm(false)}
          />
        )}
      </div>
    </div>
  );
}
