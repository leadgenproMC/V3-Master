"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, ShieldCheck } from "lucide-react";

import CompetitorsList from "@/features/markets/components/CompetitorsList";
import CompetitorForm from "@/features/markets/components/CompetitorForm";
import CompetitorComparison from "@/features/markets/components/CompetitorComparison";
import type { Competitor } from "@/features/markets/contracts/competitor.schema";

interface CompetitorsPageClientProps {
  workspaceId: string;
  userId: string;
}

export default function CompetitorsPageClient({
  workspaceId,
  userId,
}: CompetitorsPageClientProps) {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [openForm, setOpenForm] = useState(false);
  const [editingCompetitor, setEditingCompetitor] = useState<
    Competitor | null
  >(null);
  const [selectedForComparison, setSelectedForComparison] = useState<
    string[]
  >([]);

  useEffect(() => {
    loadCompetitors();
  }, [workspaceId]);

  async function loadCompetitors() {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/markets/competitors?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudieron cargar los competidores.");
      }

      const data = await response.json();
      setCompetitors(data.competitors ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete(competitor: Competitor) {
    if (
      !window.confirm(
        `¿Eliminar la ficha de "${competitor.name}"?`
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/markets/competitors/${encodeURIComponent(competitor.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudo eliminar el competidor.");
      }

      setCompetitors((current) =>
        current.filter((c) => c.id !== competitor.id)
      );
      setSelectedForComparison((current) =>
        current.filter((id) => id !== competitor.id)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    }
  }

  function handleSave(savedCompetitor: Competitor) {
    setCompetitors((current) => {
      const exists = current.some((c) => c.id === savedCompetitor.id);
      if (exists) {
        return current.map((c) =>
          c.id === savedCompetitor.id ? savedCompetitor : c
        );
      }
      return [savedCompetitor, ...current];
    });
    setOpenForm(false);
    setEditingCompetitor(null);
  }

  const comparisonCompetitors = competitors.filter((c) =>
    selectedForComparison.includes(c.id)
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
              Inteligencia competitiva
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
              Registra y compara fichas de competidores para entender el
              posicionamiento del mercado y encontrar oportunidades de
              diferenciación.
            </p>
          </div>
          <button
            onClick={() => {
              setEditingCompetitor(null);
              setOpenForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6000fc] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7020ff]"
          >
            <Plus size={16} />
            Nueva ficha
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-sm text-rose-200">{error}</p>
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-white">
                Fichas de competidores
              </h2>
              <p className="text-sm text-zinc-400">
                Gestiona tu biblioteca de inteligencia competitiva.
              </p>
            </div>
            {selectedForComparison.length > 0 && (
              <button
                onClick={() => setSelectedForComparison([])}
                className="
                  flex
                  items-center
                  gap-2
                  rounded-lg
                  border
                  border-white/10
                  px-3
                  py-2
                  text-xs
                  text-zinc-500
                  transition
                  hover:bg-white/5
                  hover:text-white
                "
              >
                <span className="text-[10px]">×</span>
                Limpiar selección
              </button>
            )}
          </div>

          {isLoading ? (
            <p className="text-sm text-zinc-400 italic">
              Cargando fichas de competidores…
            </p>
          ) : (
            <>
              {competitors.length > 0 && selectedForComparison.length > 0 && (
                <CompetitorComparison
                  competitors={comparisonCompetitors}
                  onCompetitorDeselect={(id) => {
                    setSelectedForComparison((current) =>
                      current.filter((cid) => cid !== id)
                    );
                  }}
                />
              )}

              <CompetitorsList
                competitors={competitors}
                onCompetitorSelect={(competitor) => {
                  setEditingCompetitor(competitor);
                  setOpenForm(true);
                }}
                onDelete={handleDelete}
              />

              {competitors.length > 0 && (
                <div className="mt-6 pt-6 border-t border-white/10">
                  <p className="text-xs text-zinc-500 mb-3">
                    Selecciona hasta 3 competidores para comparar sus fichas lado a lado.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {competitors.map((competitor) => {
                      const isSelected =
                        selectedForComparison.includes(competitor.id);
                      return (
                        <button
                          key={competitor.id}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedForComparison((current) =>
                                current.filter((cid) => cid !== competitor.id)
                              );
                            } else if (
                              selectedForComparison.length < 3
                            ) {
                              setSelectedForComparison((current) => [
                                ...current,
                                competitor.id,
                              ]);
                            }
                          }}
                          className={`
                            flex
                            items-center
                            gap-2
                            rounded-lg
                            border
                            px-3
                            py-2
                            text-xs
                            transition
                            ${isSelected
                              ? "border-[#6000fc] bg-[#6000fc]/[0.12] text-white"
                              : "border-white/10 text-zinc-500 hover:border-white/20 hover:bg-white/5"}
                          `}
                        >
                          <ShieldCheck
                            size={12}
                            className={
                              isSelected ? "text-[#6000fc]" : "text-zinc-400"
                            }
                          />
                          {competitor.name}
                          {isSelected && (
                            <span className="text-[10px] text-[#6000fc]">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {openForm && (
          <CompetitorForm
            competitor={editingCompetitor ?? undefined}
            workspaceId={workspaceId}
            userId={userId}
            onSave={handleSave}
            onClose={() => {
              setOpenForm(false);
              setEditingCompetitor(null);
            }}
          />
        )}
      </div>
    </div>
  );
}
