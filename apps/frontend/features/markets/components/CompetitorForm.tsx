"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useEffect } from "react";

import {
  ArrowLeft,
  Loader2,
  Trash2,
  Edit3,
  Save,
  ChevronRight,
} from "lucide-react";

import { competitorFields } from "@/features/markets/contracts/competitor.schema";
import type { Competitor } from "@/features/markets/contracts/competitor.schema";

interface CompetitorFormProps {
  competitor?: Competitor | null;
  onSave?: (competitor: Competitor) => void;
  onClose?: () => void;
  workspaceId: string;
  userId: string;
}

interface FieldValue {
  key: string;
  label: string;
  value: string;
}

export default function CompetitorForm({
  competitor,
  onSave,
  onClose,
  workspaceId,
  userId,
}: CompetitorFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<FieldValue[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  const router = useRouter();
  const params = useParams();

  useEffect(() => {
    if (competitor) {
      const initial: FieldValue[] = [
        { key: "name", label: "Nombre del competidor", value: competitor.name },
        { key: "sector", label: "Sector o industria", value: competitor.sector },
        { key: "website", label: "Sitio web", value: competitor.website ?? "" },
        ...competitorFields.map((f) => ({
          key: f.key,
          label: f.label,
          value: (competitor as any)[f.key] ?? "",
        })),
      ];
      setFields(initial);
    } else {
      const initial: FieldValue[] = [
        { key: "name", label: "Nombre del competidor", value: "" },
        { key: "sector", label: "Sector o industria", value: "" },
        { key: "website", label: "Sitio web", value: "" },
        ...competitorFields.map((f) => ({
          key: f.key,
          label: f.label,
          value: "",
        })),
      ];
      setFields(initial);
    }
  }, [competitor]);

  const handleChange = (index: number, value: string) => {
    setFields((prev) => {
      const next = [...prev];
      next[index].value = value;
      setIsDirty(true);
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const nameField = fields.find((f) => f.key === "name");
      const sectorField = fields.find((f) => f.key === "sector");

      if (!nameField?.value.trim()) {
        setError("El nombre del competidor es obligatorio.");
        setIsLoading(false);
        return;
      }
      if (!sectorField?.value.trim()) {
        setError("El sector es obligatorio.");
        setIsLoading(false);
        return;
      }

      const websiteField = fields.find((f) => f.key === "website");
      let websiteValue: string | null = null;
      if (websiteField?.value.trim()) {
        try {
          new URL(websiteField.value);
          websiteValue = websiteField.value;
        } catch {
          setError("La URL del sitio web no es válida.");
          setIsLoading(false);
          return;
        }
      }

      const payload: any = {
        name: nameField.value.trim(),
        sector: sectorField.value.trim(),
        website: websiteValue,
      };

      competitorFields.forEach((cf) => {
        const field = fields.find((f) => f.key === cf.key);
        if (field) {
          payload[cf.key] = field.value.trim() || null;
        }
      });

      if (competitor?.id) {
        const response = await fetch(
          `/api/markets/competitors/${encodeURIComponent(competitor.id)}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          }
        );

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error ?? "Error actualizando competidor");
        }

        const result = await response.json();
        onSave?.(result.competitor);
      } else {
        const response = await fetch("/api/markets/competitors", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error ?? "Error creando competidor");
        }

        const result = await response.json();
        onSave?.(result.competitor);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!competitor?.id) return;

    if (
      !window.confirm(
        "¿Estás seguro de que deseas eliminar esta ficha de competidor?"
      )
    ) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `/api/markets/competitors/${encodeURIComponent(competitor.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Error eliminando competidor");
      }

      onClose?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const isEditMode = !!competitor;

  return (
    <div className="
      max-w-4xl
      mx-auto
      space-y-6
      px-6
      py-4
    ">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
            {isEditMode ? "Editar competidor" : "Nuevo competidor"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            {isEditMode ? competitor?.name : "Ficha de competidor"}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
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
            </button>
          )}
          {isEditMode && competitor && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isLoading}
              className="
                flex
                items-center
                gap-2
                rounded-lg
                border
                border-rose-500/30
                px-3
                py-2
                text-sm
                text-rose-300
                transition
                hover:bg-rose-500/10
                disabled:opacity-50
              "
            >
              <Trash2 size={16} />
              Eliminar
            </button>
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
              htmlFor="competitor-name"
              className="block text-sm font-medium text-white/80"
            >
              Nombre del competidor
            </label>
            <input
              id="competitor-name"
              defaultValue={fields.find((f) => f.key === "name")?.value}
              onChange={(e) =>
                handleChange(
                  fields.findIndex((f) => f.key === "name"),
                  e.target.value
                )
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
                placeholder:text-white/25
                focus:border-[#6000fc]/70
              "
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="competitor-sector"
              className="block text-sm font-medium text-white/80"
            >
              Sector o industria
            </label>
            <input
              id="competitor-sector"
              defaultValue={fields.find((f) => f.key === "sector")?.value}
              onChange={(e) =>
                handleChange(
                  fields.findIndex((f) => f.key === "sector"),
                  e.target.value
                )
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
                placeholder:text-white/25
                focus:border-[#6000fc]/70
              "
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="competitor-website"
              className="block text-sm font-medium text-white/80"
            >
              Sitio web
            </label>
            <input
              id="competitor-website"
              type="url"
              defaultValue={fields.find((f) => f.key === "website")?.value}
              onChange={(e) =>
                handleChange(
                  fields.findIndex((f) => f.key === "website"),
                  e.target.value
                )
              }
              placeholder="https://ejemplo.com"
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
                placeholder:text-white/25
                focus:border-[#6000fc]/70
              "
            />
          </div>
        </div>

        <div className="space-y-4">
          {fields
            .filter((f) => f.key !== "name" && f.key !== "sector" && f.key !== "website")
            .map((field, index) => {
              const actualIndex = 3 + index;
              return (
                <div key={field.key} className="space-y-2">
                  <label
                    htmlFor={`competitor-${field.key}`}
                    className="block text-sm font-medium text-white/80"
                  >
                    {field.label}
                  </label>
                  <textarea
                    id={`competitor-${field.key}`}
                    defaultValue={field.value}
                    rows={3}
                    onChange={(e) =>
                      handleChange(actualIndex, e.target.value)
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
                      placeholder:text-white/25
                      focus:border-[#6000fc]/70
                      resize-y
                    "
                  />
                </div>
              );
            })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
          <span className="text-xs text-zinc-500">
            {isDirty ? "Cambios sin guardar" : "Listo para guardar"}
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
            {isLoading ? "Guardando…" : isEditMode ? "Actualizar" : "Crear ficha"}
          </button>
        </div>
      </form>
    </div>
  );
}
