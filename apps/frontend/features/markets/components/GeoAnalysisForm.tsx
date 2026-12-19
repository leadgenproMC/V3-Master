"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save, Loader2, MapPin, BarChart3 } from "lucide-react";

import {
  demandLevelLabels,
  type DemandLevel,
} from "@/features/markets/contracts/geo-scenario.schema";

interface GeoAnalysisFormProps {
  onSave?: (analysis: any) => void;
  onClose?: () => void;
  workspaceId: string;
  userId: string;
}

export default function GeoAnalysisForm({
  onSave,
  onClose,
  workspaceId,
  userId,
}: GeoAnalysisFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    country: "",
    region: "",
    city: "",
    sector: "",
    demand_level: "medium" as DemandLevel,
    competitor_count: 0,
    avg_price_level: "",
    entry_barriers: "",
    expansion_potential: "",
  });

  const handleChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      if (!formData.country.trim()) {
        setError("El país es obligatorio.");
        setIsLoading(false);
        return;
      }
      if (!formData.sector.trim()) {
        setError("El sector es obligatorio.");
        setIsLoading(false);
        return;
      }

      const payload = {
        country: formData.country.trim(),
        region: formData.region.trim() || null,
        city: formData.city.trim() || null,
        sector: formData.sector.trim(),
        demand_level: formData.demand_level,
        competitor_count: parseInt(String(formData.competitor_count)) || 0,
        avg_price_level: formData.avg_price_level.trim() || null,
        entry_barriers: formData.entry_barriers.trim() || null,
        expansion_potential: formData.expansion_potential.trim() || null,
      };

      const response = await fetch("/api/markets/geo-analysis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Error creando análisis geográfico");
      }

      const result = await response.json();
      onSave?.(result.analysis);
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
            Análisis geográfico de mercado
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            Nuevo análisis por territorio
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {onClose && (
            <Link
              href={`/es/workspace/${workspaceId}/markets/geo`}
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
              htmlFor="geo-country"
              className="block text-sm font-medium text-white/80"
            >
              País
            </label>
            <input
              id="geo-country"
              defaultValue={formData.country}
              onChange={(e) => handleChange("country", e.target.value)}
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
              htmlFor="geo-region"
              className="block text-sm font-medium text-white/80"
            >
              Región
            </label>
            <input
              id="geo-region"
              defaultValue={formData.region}
              onChange={(e) => handleChange("region", e.target.value)}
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
              htmlFor="geo-city"
              className="block text-sm font-medium text-white/80"
            >
              Ciudad
            </label>
            <input
              id="geo-city"
              defaultValue={formData.city}
              onChange={(e) => handleChange("city", e.target.value)}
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
              htmlFor="geo-sector"
              className="block text-sm font-medium text-white/80"
            >
              Sector
            </label>
            <input
              id="geo-sector"
              defaultValue={formData.sector}
              onChange={(e) => handleChange("sector", e.target.value)}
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
              htmlFor="geo-demand"
              className="block text-sm font-medium text-white/80"
            >
              Nivel de demanda
            </label>
            <select
              id="geo-demand"
              defaultValue={formData.demand_level}
              onChange={(e) =>
                handleChange("demand_level", e.target.value as DemandLevel)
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
              {Object.entries(demandLevelLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="geo-competitors"
              className="block text-sm font-medium text-white/80"
            >
              Número de competidores
            </label>
            <input
              type="number"
              id="geo-competitors"
              defaultValue={formData.competitor_count}
              onChange={(e) =>
                handleChange("competitor_count", e.target.value)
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
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="geo-price"
              className="block text-sm font-medium text-white/80"
            >
              Nivel de precios promedio
            </label>
            <input
              id="geo-price"
              defaultValue={formData.avg_price_level}
              onChange={(e) => handleChange("avg_price_level", e.target.value)}
              placeholder="Ej: Alto, Medio, Bajo"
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
              htmlFor="geo-barriers"
              className="block text-sm font-medium text-white/80"
            >
              Barreras de entrada
            </label>
            <textarea
              id="geo-barriers"
              defaultValue={formData.entry_barriers}
              rows={3}
              onChange={(e) => handleChange("entry_barriers", e.target.value)}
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
              htmlFor="geo-potential"
              className="block text-sm font-medium text-white/80"
            >
              Potencial de expansión
            </label>
            <textarea
              id="geo-potential"
              defaultValue={formData.expansion_potential}
              rows={3}
              onChange={(e) =>
                handleChange("expansion_potential", e.target.value)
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
                resize-y
              "
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
          <span className="text-xs text-zinc-500">
            Análisis de inteligencia geográfica para decisiones de expansión.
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
            {isLoading ? "Guardando…" : "Guardar análisis"}
          </button>
        </div>
      </form>
    </div>
  );
}
