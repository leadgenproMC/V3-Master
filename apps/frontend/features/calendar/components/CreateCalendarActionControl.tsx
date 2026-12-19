"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

interface CreateCalendarActionControlProps {
  workspaceId: string;
  onCreated: () => void;
}

export function CreateCalendarActionControl({
  workspaceId,
  onCreated,
}: CreateCalendarActionControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scheduledAt && !dueAt) {
      setError("Indica una fecha o un vencimiento.");
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      const response = await fetch(
        `/api/calendar/entries?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            description: description || null,
            scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
            dueAt: dueAt ? new Date(dueAt).toISOString() : null,
          }),
        },
      );

      if (!response.ok) {
        throw new Error("No se pudo guardar la acción.");
      }

      setTitle("");
      setDescription("");
      setScheduledAt("");
      setDueAt("");
      setIsOpen(false);
      onCreated();
    } catch {
      setError("No se pudo guardar la acción.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="flex items-center gap-2 rounded-lg border border-white/10 px-2 py-2 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white sm:px-3"
        aria-label="Nueva acción"
        aria-expanded={isOpen}
        aria-controls="calendar-action-form"
        onClick={() => {
          setIsOpen((open) => !open);
          setError("");
        }}
      >
        <Plus size={16} />
        <span className="hidden sm:inline">Nueva acción</span>
      </button>

      {isOpen && (
        <form
          id="calendar-action-form"
          onSubmit={handleSubmit}
          className="absolute right-0 top-12 z-30 w-80 space-y-3 rounded-xl border border-white/10 bg-zinc-950 p-4 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-white">Planificar acción</h3>
            <button
              type="button"
              className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"
              aria-label="Cerrar formulario"
              onClick={() => setIsOpen(false)}
            >
              <X size={16} />
            </button>
          </div>
          <label className="block space-y-1 text-sm text-zinc-300">
            <span>Acción</span>
            <input
              required
              maxLength={200}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-[#6000fc]/70"
            />
          </label>
          <label className="block space-y-1 text-sm text-zinc-300">
            <span>Descripción</span>
            <textarea
              maxLength={2000}
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full resize-y rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-[#6000fc]/70"
            />
          </label>
          <label className="block space-y-1 text-sm text-zinc-300">
            <span>Fecha</span>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              className="w-full rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-[#6000fc]/70"
            />
          </label>
          <label className="block space-y-1 text-sm text-zinc-300">
            <span>Vencimiento</span>
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              className="w-full rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-[#6000fc]/70"
            />
          </label>
          {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-lg bg-[#6000fc] px-3 py-2 text-sm font-medium text-white transition hover:bg-[#710dff] disabled:opacity-50"
          >
            {isSaving ? "Guardando…" : "Guardar acción"}
          </button>
        </form>
      )}
    </div>
  );
}
