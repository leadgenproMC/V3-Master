"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save, Loader2, Target, Clock } from "lucide-react";

import {
  scenarioTypeLabels,
  scenarioStatusLabels,
  type ScenarioType,
  type ScenarioStatus,
} from "@/features/markets/contracts/geo-scenario.schema";

interface ScenarioFormProps {
  onSave?: (scenario: any) => void;
  onClose?: () => void;
  workspaceId: string;
  userId: string;
}

export default function ScenarioForm({
  onSave,
  onClose,
  workspaceId,
  userId,
}: ScenarioFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    scenario_type: "custom" as ScenarioType,
    description: "",
    hypothesis: "",
    time_horizon: "",
    confidence_level: "" as "low" | "medium" | "high" | "",
  });

  const handleChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      if (!formData.name.trim()) {
        setError("El nombre del escenario es obligatorio.");
        setIsLoading(false);
        return;
      }

      const payload = {
        name: formData.name.trim(),
        scenario_type: formData.scenario_type,
        description: formData.description.trim() || null,
        hypothesis: formData.hypothesis.trim() || null,
        time_horizon: formData.time_horizon.trim() || null,
        confidence_level:
          formData.confidence_level || null,
        variables: {},
        possible_outcomes: [],
        risks: [],
        opportunities: [],
        comparison_data: [],
      };

      const response = await fetch("/api/markets/scenarios", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Error creando escenario");
      }

      const result = await response.json();
      onSave?.(result.scenario);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="
      max-w-2xl
      mx-auto
      space-y-6
      px-6
      py-4
    ">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
            Simulación de escenarios estratégicos
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            Nuevo escenario
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {onClose && (
            <Link
              href={`/es/workspace/${workspaceId}/markets/scenarios`}
              className="
                flex
                items-center
                gap-2
                rounded-lg
                border
                border-white/10
                px-3
                py-2
                text-sm
                text-white/70
                transition
                hover:bg-white/5
                hover:text-white
              "
            >
              <ArrowLeft size={16} />
              Volver
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
          <p className="text-sm text-rose-200">{error}</p>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label
              htmlFor="scenario-name"
              className="block text-sm font-medium text-white/80"
            >
              Nombre del escenario
            </label>
            <input
              id="scenario-name"
              defaultValue={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              placeholder="Ej: Guerra de precios en sector X"
              className="
                w-full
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
                focus:border-[#6000fc]/70
              "
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="scenario-type"
              className="block text-sm font-medium text-white/80"
            >
              Tipo de escenario
            </label>
            <select
              id="scenario-type"
              defaultValue={formData.scenario_type}
              onChange={(e) =>
                handleChange("scenario_type", e.target.value as ScenarioType)
              }
              className="
                w-full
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
                focus:border-[#6000fc]/70
              "
            >
              {Object.entries(scenarioTypeLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="scenario-confidence"
              className="block text-sm font-medium text-white/80"
            >
              Nivel de confianza
            </label>
            <select
              id="scenario-confidence"
              defaultValue={formData.confidence_level}
              onChange={(e) =>
                handleChange("confidence_level", e.target.value as any)
              }
              className="
                w-full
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
                focus:border-[#6000fc]/70
              "
            >
              <option value="">Seleccionar</option>
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="scenario-horizon"
              className="block text-sm font-medium text-white/80"
            >
              Horizonte temporal
            </label>
            <input
              id="scenario-horizon"
              defaultValue={formData.time_horizon}
              onChange={(e) => handleChange("time_horizon", e.target.value)}
              placeholder="Ej: 12 meses, 3 años"
              className="
                w-full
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
                focus:border-[#6000fc]/70
              "
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="scenario-description"
              className="block text-sm font-medium text-white/80"
            >
              Descripción
            </label>
            <textarea
              id="scenario-description"
              defaultValue={formData.description}
              rows={3}
              onChange={(e) => handleChange("description", e.target.value)}
              className="
                w-full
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
                focus:border-[#6000fc]/70
                resize-y
              "
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="scenario-hypothesis"
              className="block text-sm font-medium text-white/80"
            >
              Hipótesis
            </label>
            <textarea
              id="scenario-hypothesis"
              defaultValue={formData.hypothesis}
              rows={4}
              onChange={(e) => handleChange("hypothesis", e.target.value)}
              placeholder="Describe qué estás simulando y qué esperas observar"
              className="
                w-full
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
                focus:border-[#6000fc]/70
                resize-y
              "
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
          <span className="text-xs text-zinc-500">
            Simula situaciones estratégicas para evaluar riesgos y oportunidades.
          </span>
          <button
            type="submit"
            disabled={isLoading}
            className="
              flex
              items-center
              gap-2
              rounded-xl
              bg-[#6000fc]
              px-5
              py-3
              text-sm
              font-semibold
              text-white
              transition
              hover:bg-[#7020ff]
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            {isLoading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            {isLoading ? "Guardando…" : "Guardar escenario"}
          </button>
        </div>
      </form>
    </div>
  );
}
