"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Target } from "lucide-react";

import ScenarioForm from "@/features/markets/components/ScenarioForm";
import ScenarioList from "@/features/markets/components/ScenarioList";
import type { MarketScenarioSimulation } from "@/features/markets/contracts/geo-scenario.schema";

interface ScenarioPageProps {
  workspaceId: string;
  userId: string;
}

export default function ScenarioPage({
  workspaceId,
  userId,
}: ScenarioPageProps) {
  const [scenarios, setScenarios] = useState<MarketScenarioSimulation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [openForm, setOpenForm] = useState(false);

  useEffect(() => {
    loadScenarios();
  }, [workspaceId]);

  async function loadScenarios() {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/markets/scenarios?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudieron cargar los escenarios.");
      }

      const data = await response.json();
      setScenarios(data.scenarios ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete(scenario: MarketScenarioSimulation) {
    if (
      !window.confirm(
        `¿Eliminar el escenario "${scenario.name}"?`
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/markets/scenarios/${encodeURIComponent(scenario.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudo eliminar el escenario.");
      }

      setScenarios((current) =>
        current.filter((s) => s.id !== scenario.id)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    }
  }

  function handleSave(saved: any) {
    setScenarios((current) => [saved, ...current]);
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
              Simulación de escenarios
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
              Simula guerras de precios, entrada de competidores, expansión
              internacional, cambios de demanda y otros escenarios estratégicos.
            </p>
          </div>
          <button
            onClick={() => setOpenForm(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6000fc] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7020ff]"
          >
            <Target size={16} />
            Nuevo escenario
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
              Cargando escenarios…
            </p>
          ) : (
            <ScenarioList
              scenarios={scenarios}
              onDelete={handleDelete}
            />
          )}
        </div>

        {openForm && (
          <ScenarioForm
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
