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
  ShieldCheck,
  Target,
  Users,
  Clock,
} from "lucide-react";

import {
  libraryVisibilityLabels,
  libraryContentTypeLabels,
  type LibraryVisibility,
  type LibraryContentType,
} from "@/features/markets/contracts/knowledge.schema";
import type { KnowledgeItem } from "@/features/markets/contracts/knowledge.schema";

interface KnowledgeLibraryFormProps {
  item?: KnowledgeItem | null;
  onSave?: (item: KnowledgeItem) => void;
  onClose?: () => void;
  workspaceId: string;
  userId: string;
}

interface FieldValue {
  key: string;
  label: string;
  value: string;
}

export default function KnowledgeLibraryForm({
  item,
  onSave,
  onClose,
  workspaceId,
  userId,
}: KnowledgeLibraryFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<FieldValue[]>([]);
  const [selectedVisibility, setSelectedVisibility] = useState<LibraryVisibility>(
    "private"
  );
  const [selectedContentType, setSelectedContentType] = useState<LibraryContentType>(
    "note"
  );
  const [tags, setTags] = useState<string[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  const router = useRouter();
  const params = useParams();

  useEffect(() => {
    if (item) {
      const initial: FieldValue[] = [
        { key: "title", label: "Título", value: item.title },
        { key: "description", label: "Descripción", value: item.description ?? "" },
        { key: "content", label: "Contenido", value: JSON.stringify(item.content, null, 2) },
      ];
      setFields(initial);
      setSelectedVisibility(item.visibility);
      setSelectedContentType(item.content_type);
      setTags(item.tags ?? []);
    } else {
      const initial: FieldValue[] = [
        { key: "title", label: "Título", value: "" },
        { key: "description", label: "Descripción", value: "" },
        { key: "content", label: "Contenido", value: "" },
      ];
      setFields(initial);
    }
  }, [item]);

  const handleChange = (index: number, value: string) => {
    setFields((prev) => {
      const next = [...prev];
      next[index].value = value;
      setIsDirty(true);
      return next;
    });
  };

  const handleTagsChange = (newTags: string[]) => {
    setTags(newTags);
    setIsDirty(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const titleField = fields.find((f) => f.key === "title");

      if (!titleField?.value.trim()) {
        setError("El título es obligatorio.");
        setIsLoading(false);
        return;
      }

      let contentValue: any = {};
      const contentField = fields.find((f) => f.key === "content");
      if (contentField?.value.trim()) {
        try {
          contentValue = JSON.parse(contentField.value);
        } catch {
          contentValue = { text: contentField.value };
        }
      }

      const payload: any = {
        title: titleField.value.trim(),
        visibility: selectedVisibility,
        content_type: selectedContentType,
        tags,
        content: contentValue,
      };

      const descriptionField = fields.find((f) => f.key === "description");
      if (descriptionField) {
        payload.description = descriptionField.value.trim() || null;
      }

      if (item?.id) {
        const response = await fetch(
          `/api/markets/library/${encodeURIComponent(item.id)}`,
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
          throw new Error(data.error ?? "Error actualizando elemento");
        }

        const result = await response.json();
        onSave?.(result.item);
      } else {
        const response = await fetch("/api/markets/library", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error ?? "Error creando elemento");
        }

        const result = await response.json();
        onSave?.(result.item);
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
    if (!item?.id) return;

    if (
      !window.confirm(
        "¿Estás seguro de que deseas eliminar este elemento?"
      )
    ) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `/api/markets/library/${encodeURIComponent(item.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Error eliminando elemento");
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

  const isEditMode = !!item;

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
            {isEditMode ? "Editar elemento" : "Nuevo elemento"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white">
            {isEditMode ? item?.title : "Biblioteca de conocimiento"}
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
          {isEditMode && item && (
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div className="space-y-2">
            <label
              htmlFor="library-title"
              className="block text-sm font-medium text-white/80"
            >
              Título
            </label>
            <input
              id="library-title"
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
              htmlFor="library-visibility"
              className="block text-sm font-medium text-white/80"
            >
              Visibilidad
            </label>
            <select
              id="library-visibility"
              defaultValue={selectedVisibility}
              onChange={(e) => setSelectedVisibility(e.target.value as LibraryVisibility)}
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
              {Object.entries(libraryVisibilityLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="library-content-type"
              className="block text-sm font-medium text-white/80"
            >
              Tipo de contenido
            </label>
            <select
              id="library-content-type"
              defaultValue={selectedContentType}
              onChange={(e) => setSelectedContentType(e.target.value as LibraryContentType)}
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
              {Object.entries(libraryContentTypeLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {fields.map((field, index) => (
            <div key={field.key} className="space-y-2">
              <label
                htmlFor={`library-${field.key}`}
                className="block text-sm font-medium text-white/80"
              >
                {field.label}
              </label>
              <textarea
                id={`library-${field.key}`}
                defaultValue={field.value}
                rows={field.key === "content" ? 8 : 3}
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
                  font-mono
                "
              />
            </div>
          ))}

          <div className="space-y-2">
            <label className="block text-sm font-medium text-white/80">
              Etiquetas
            </label>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="
                    inline-flex
                    items-center
                    gap-1.5
                    rounded-lg
                    border
                    border-white/10
                    bg-white/[0.03]
                    px-2.5
                    py-1
                    text-xs
                    text-zinc-400
                  "
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() =>
                      setTags((current) =>
                        current.filter((t) => t !== tag)
                    )
                    }
                    className="
                      p-1
                      text-zinc-500
                      hover:text-rose-400
                    "
                    aria-label="Eliminar etiqueta"
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                type="text"
                placeholder="Nueva etiqueta (presiona Enter)"
                className="
                  flex-1
                  rounded-lg
                  border
                  border-white/10
                  bg-black/25
                  px-3
                  py-2
                  text-sm
                  text-white
                  outline-none
                  transition
                  focus:border-[#6000fc]/70
                "
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const value = (e.target as HTMLInputElement).value.trim();
                    if (value && !tags.includes(value)) {
                      setTags([...tags, value]);
                      (e.target as HTMLInputElement).value = "";
                      setIsDirty(true);
                    }
                  }
                }}
              />
            </div>
            <p className="text-[10px] text-zinc-500">
              Separa las etiquetas con Enter. Ej: mercado, competencia, 2026
            </p>
          </div>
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
            {isLoading ? "Guardando…" : isEditMode ? "Actualizar" : "Guardar en biblioteca"}
          </button>
        </div>
      </form>
    </div>
  );
}
