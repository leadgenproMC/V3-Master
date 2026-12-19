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
  FileText,
  BarChart3,
  Target,
  Users,
} from "lucide-react";

import {
  reportTypes,
  reportModalities,
  reportStatusLabels,
} from "@/features/markets/contracts/report.schema";
import type { MarketIntelligenceReport } from "@/features/markets/contracts/report.schema";

interface ReportFormProps {
  report?: MarketIntelligenceReport | null;
  onSave?: (report: MarketIntelligenceReport) => void;
  onClose?: () => void;
  workspaceId: string;
  userId: string;
}

interface FieldValue {
  key: string;
  label: string;
  value: string;
}

export default function ReportForm({
  report,
  onSave,
  onClose,
  workspaceId,
  userId,
}: ReportFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<FieldValue[]>([]);
  const [selectedType, setSelectedType] = useState<string>("market");
  const [selectedModality, setSelectedModality] = useState<string>("on_demand");
  const [isDirty, setIsDirty] = useState(false);

  const router = useRouter();
  const params = useParams();

  useEffect(() => {
    if (report) {
      const initial: FieldValue[] = [
        { key: "title", label: "Título del informe", value: report.title },
        { key: "description", label: "Descripción", value: report.description ?? "" },
        { key: "executive_summary", label: "Resumen ejecutivo", value: report.executive_summary ?? "" },
        { key: "conclusions", label: "Conclusiones", value: report.conclusions ?? "" },
        { key: "recommendations", label: "Recomendaciones", value: report.recommendations ?? "" },
      ];
      setFields(initial);
      setSelectedType(report.report_type);
      setSelectedModality(report.modality);
    } else {
      const initial: FieldValue[] = [
        { key: "title", label: "Título del informe", value: "" },
        { key: "description", label: "Descripción", value: "" },
        { key: "executive_summary", label: "Resumen ejecutivo", value: "" },
        { key: "conclusions", label: "Conclusiones", value: "" },
        { key: "recommendations", label: "Recomendaciones", value: "" },
      ];
      setFields(initial);
    }
  }, [report]);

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
      const titleField = fields.find((f) => f.key === "title");

      if (!titleField?.value.trim()) {
        setError("El título del informe es obligatorio.");
        setIsLoading(false);
        return;
      }

      const payload: any = {
        title: titleField.value.trim(),
        report_type: selectedType,
        modality: selectedModality,
      };

      fields.forEach((field) => {
        if (field.key !== "title") {
          payload[field.key] = field.value.trim() || null;
        }
      });

      if (report?.id) {
        const response = await fetch(
          `/api/markets/reports/${encodeURIComponent(report.id)}`,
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
          throw new Error(data.error ?? "Error actualizando informe");
        }

        const result = await response.json();
        onSave?.(result.report);
      } else {
        const response = await fetch("/api/markets/reports", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error ?? "Error creando informe");
        }

        const result = await response.json();
        onSave?.(result.report);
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
    if (!report?.id) return;

    if (
      !window.confirm(
        "¿Estás seguro de que deseas eliminar este informe?"
      )
    ) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `/api/markets/reports/${encodeURIComponent(report.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Error eliminando informe");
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

  const isEditMode = !!report;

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
            {isEditMode ? "Editar informe" : "Nuevo informe"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            {isEditMode ? report?.title : "Informe de inteligencia"}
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
          {isEditMode && report && (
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
              htmlFor="report-title"
              className="block text-sm font-medium text-white/80"
            >
              Título del informe
            </label>
            <input
              id="report-title"
              defaultValue={fields.find((f) => f.key === "title")?.value}
              onChange={(e) =>
                handleChange(
                  fields.findIndex((f) => f.key === "title"),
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
              htmlFor="report-type"
              className="block text-sm font-medium text-white/80"
            >
              Tipo de informe
            </label>
            <select
              id="report-type"
              defaultValue={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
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
              {reportTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="report-modality"
              className="block text-sm font-medium text-white/80"
            >
              Modalidad
            </label>
            <select
              id="report-modality"
              defaultValue={selectedModality}
              onChange={(e) => setSelectedModality(e.target.value)}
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
              {reportModalities.map((modality) => (
                <option key={modality.value} value={modality.value}>
                  {modality.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {fields.map((field, index) => (
            <div key={field.key} className="space-y-2">
              <label
                htmlFor={`report-${field.key}`}
                className="block text-sm font-medium text-white/80"
              >
                {field.label}
              </label>
              <textarea
                id={`report-${field.key}`}
                defaultValue={field.value}
                rows={4}
                onChange={(e) => handleChange(index, e.target.value)}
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
          ))}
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
            {isLoading ? "Guardando…" : isEditMode ? "Actualizar" : "Crear informe"}
          </button>
        </div>
      </form>
    </div>
  );
}
