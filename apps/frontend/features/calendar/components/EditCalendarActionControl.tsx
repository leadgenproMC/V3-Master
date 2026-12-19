"use client";

import { useState } from "react";
import { Pencil, X } from "lucide-react";
import type { CalendarEntry } from "../contracts/calendar-entry.schema";

interface EditCalendarActionControlProps {
  entry: CalendarEntry;
  workspaceId: string;
  disabled: boolean;
  onUpdated: () => void;
}

function toLocalDateTime(value: string | null): string {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

export function EditCalendarActionControl({
  entry,
  workspaceId,
  disabled,
  onUpdated,
}: EditCalendarActionControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState(entry.title);
  const [description, setDescription] = useState(entry.description ?? "");
  const [scheduledAt, setScheduledAt] = useState(toLocalDateTime(entry.scheduledAt));
  const [dueAt, setDueAt] = useState(toLocalDateTime(entry.dueAt));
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
      const query = new URLSearchParams({ workspaceId });
      const response = await fetch(`/api/calendar/entries?${query.toString()}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId: entry.id,
          title,
          description: description || null,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          dueAt: dueAt ? new Date(dueAt).toISOString() : null,
        }),
      });
      if (!response.ok) {
        throw new Error("No se pudo guardar la acción.");
      }
      setIsOpen(false);
      onUpdated();
    } catch {
      setError("No se pudo guardar la acción.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <span className="relative">
      <button
        type="button"
        className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-violet-200 disabled:opacity-50"
        aria-label={`Editar: ${entry.title}`}
        aria-expanded={isOpen}
        disabled={disabled}
        onClick={() => {
          setIsOpen((open) => !open);
          setError("");
        }}
      >
        <Pencil size={13} />
      </button>
      {isOpen && (
        <form
          onSubmit={handleSubmit}
          className="absolute right-0 top-7 z-40 w-72 space-y-3 rounded-xl border border-white/10 bg-zinc-950 p-4 text-left shadow-xl"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-white">Editar acción</h3>
            <button
              type="button"
              className="rounded-lg p-1 text-zinc-400 hover:bg-white/5 hover:text-white"
              aria-label="Cerrar edición"
              onClick={() => setIsOpen(false)}
            >
              <X size={15} />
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
            {isSaving ? "Guardando…" : "Guardar cambios"}
          </button>
        </form>
      )}
    </span>
  );
}
