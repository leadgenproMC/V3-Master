"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  calendarEntriesResponseSchema,
  type CalendarEntry,
} from "../contracts/calendar-entry.schema";
import { CreateCalendarActionControl } from "./CreateCalendarActionControl";
import { EditCalendarActionControl } from "./EditCalendarActionControl";
import { CalendarSharingControl } from "./CalendarSharingControl";

interface CalendarViewProps {
  workspaceId: string;
  locale: string;
}

const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function entryDates(entry: CalendarEntry): string[] {
  if (entry.entryType === "activity") {
    return entry.occurredAt ? [dateKey(new Date(entry.occurredAt))] : [];
  }
  if (entry.status === "completed") {
    return entry.completedAt ? [dateKey(new Date(entry.completedAt))] : [];
  }

  return [entry.scheduledAt, entry.dueAt]
    .filter((value): value is string => value !== null)
    .map((value) => dateKey(new Date(value)))
    .filter((value, index, values) => values.indexOf(value) === index);
}

export function CalendarView({ workspaceId, locale }: CalendarViewProps) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [error, setError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [updatingEntryId, setUpdatingEntryId] = useState<string | null>(null);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const monthTitle = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(visibleMonth);

  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + totalDays) / 7) * 7;

    return Array.from({ length: cellCount }, (_, index) =>
      new Date(year, month, index - firstWeekday + 1),
    );
  }, [visibleMonth]);

  useEffect(() => {
    const controller = new AbortController();
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + totalDays) / 7) * 7;
    const start = new Date(year, month, 1 - firstWeekday);
    const end = new Date(year, month, 1 - firstWeekday + cellCount);
    const query = new URLSearchParams({
      workspaceId,
      from: start.toISOString(),
      to: end.toISOString(),
    });

    fetch(`/api/calendar/entries?${query.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload: unknown = await response.json();
        const parsed = calendarEntriesResponseSchema.safeParse(payload);
        if (!response.ok || !parsed.success) {
          throw new Error("No se pudieron cargar las actividades.");
        }
        setEntries(parsed.data.entries);
        setError("");
      })
      .catch(() => {
        if (controller.signal.aborted) {
          return;
        }
        setEntries([]);
        setError("No se pudieron cargar las actividades del calendario.");
      });

    return () => controller.abort();
  }, [visibleMonth, workspaceId, refreshVersion]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`calendar-entries-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "calendar_entries",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        () => setRefreshVersion((version) => version + 1),
      )
      .subscribe();
    const refreshInterval = window.setInterval(
      () => setRefreshVersion((version) => version + 1),
      60_000,
    );

    return () => {
      window.clearInterval(refreshInterval);
      void supabase.removeChannel(channel);
    };
  }, [workspaceId]);

  const entriesByDate = useMemo(() => {
    const grouped = new Map<string, CalendarEntry[]>();
    for (const entry of entries) {
      for (const key of entryDates(entry)) {
        const dayEntries = grouped.get(key) ?? [];
        dayEntries.push(entry);
        grouped.set(key, dayEntries);
      }
    }
    return grouped;
  }, [entries]);

  function moveMonth(amount: number) {
    setVisibleMonth((current) =>
      new Date(current.getFullYear(), current.getMonth() + amount, 1),
    );
  }

  async function updateEntryStatus(
    entryId: string,
    status: "completed" | "cancelled",
  ) {
    setUpdatingEntryId(entryId);
    setError("");
    try {
      const query = new URLSearchParams({ workspaceId });
      const response = await fetch(`/api/calendar/entries?${query.toString()}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId, status }),
      });

      if (!response.ok) {
        throw new Error("No se pudo actualizar la acción.");
      }

      setRefreshVersion((version) => version + 1);
    } catch {
      setError("No se pudo actualizar la acción.");
    } finally {
      setUpdatingEntryId(null);
    }
  }

  return (
    <div className="space-y-8">
      <section>
        <div className="flex items-center gap-3">
          <CalendarDays
            size={24}
            strokeWidth={1.6}
            className="text-[#6000fc]"
          />
          <h1 className="text-2xl font-semibold text-white">Calendario</h1>
        </div>
        <p className="mt-2 text-zinc-400">
          Organiza, programa y controla tus acciones.
        </p>
      </section>

      <section className="rounded-2xl border border-white/10 bg-zinc-950">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-medium capitalize text-white">{monthTitle}</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Agenda y actividad del workspace
            </p>
          </div>
          <div className="flex items-center gap-2">
            <CreateCalendarActionControl
              workspaceId={workspaceId}
              onCreated={() => setRefreshVersion((version) => version + 1)}
            />
            <CalendarSharingControl workspaceId={workspaceId} />
            <button
              type="button"
              className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:bg-white/5 hover:text-white"
              aria-label="Mes anterior"
              onClick={() => moveMonth(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:bg-white/5 hover:text-white"
              aria-label="Mes siguiente"
              onClick={() => moveMonth(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-white/10">
          {weekdays.map((day) => (
            <div
              key={day}
              className="border-r border-white/10 px-3 py-3 text-center text-xs font-medium uppercase tracking-wide text-zinc-500"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {calendarDays.map((day) => {
            const isVisibleMonth = day.getMonth() === visibleMonth.getMonth();
            const key = dateKey(day);
            const dayEntries = entriesByDate.get(key) ?? [];
            const visibleEntries = expandedDate === key
              ? dayEntries
              : dayEntries.slice(0, 3);
            return (
              <div
                key={dateKey(day)}
                className="min-h-32 border-b border-r border-white/10 p-3"
              >
                <span className={`text-sm ${isVisibleMonth ? "text-zinc-300" : "text-zinc-700"}`}>
                  {day.getDate()}
                </span>
                <ul className="mt-2 space-y-1">
                  {visibleEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className={`flex items-center gap-1 rounded-md border border-[#6000fc]/20 bg-[#6000fc]/10 px-2 py-1 text-xs text-violet-200 ${entry.status !== "planned" ? "opacity-60" : ""}`}
                      title={entry.title}
                    >
                      <span className="min-w-0 flex-1 truncate">{entry.title}</span>
                      {entry.canEdit && entry.entryType === "planned_action" && entry.status === "planned" && (
                        <span className="flex shrink-0 items-center">
                          <EditCalendarActionControl
                            entry={entry}
                            workspaceId={workspaceId}
                            disabled={updatingEntryId === entry.id}
                            onUpdated={() => setRefreshVersion((version) => version + 1)}
                          />
                          <button
                            type="button"
                            className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-emerald-300 disabled:opacity-50"
                            aria-label={`Marcar completada: ${entry.title}`}
                            disabled={updatingEntryId === entry.id}
                            onClick={() => updateEntryStatus(entry.id, "completed")}
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-rose-300 disabled:opacity-50"
                            aria-label={`Cancelar: ${entry.title}`}
                            disabled={updatingEntryId === entry.id}
                            onClick={() => updateEntryStatus(entry.id, "cancelled")}
                          >
                            <X size={13} />
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                  {dayEntries.length > 3 && (
                    <li>
                      <button
                        type="button"
                        className="px-2 text-xs text-zinc-400 hover:text-white"
                        aria-expanded={expandedDate === key}
                        onClick={() => setExpandedDate((current) => current === key ? null : key)}
                      >
                        {expandedDate === key
                          ? "Mostrar menos"
                          : `Ver ${dayEntries.length - 3} más`}
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>
        {error && (
          <p className="px-6 py-3 text-sm text-rose-300" role="status">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
