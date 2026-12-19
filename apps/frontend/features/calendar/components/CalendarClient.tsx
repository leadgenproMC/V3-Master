"use client";

import {
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";

import {
  useMemo,
  useState,
} from "react";

interface CalendarClientProps {
  workspaceId: string;
  locale: string;
}

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  channel: string;
  status: "draft" | "scheduled";
}

export default function CalendarClient({
  workspaceId,
  locale,
}: CalendarClientProps) {

  const [currentDate, setCurrentDate] =
    useState(new Date());

  const [events] =
    useState<CalendarEvent[]>([]);

  const monthLabel =
    useMemo(
      () =>
        new Intl.DateTimeFormat(
          locale,
          {
            month: "long",
            year: "numeric",
          }
        ).format(currentDate),
      [currentDate, locale]
    );

  function previousMonth() {
    setCurrentDate(
      (current) =>
        new Date(
          current.getFullYear(),
          current.getMonth() - 1,
          1
        )
    );
  }

  function nextMonth() {
    setCurrentDate(
      (current) =>
        new Date(
          current.getFullYear(),
          current.getMonth() + 1,
          1
        )
    );
  }

  return (
    <div className="space-y-8">

      <section className="flex items-start justify-between gap-6">

        <div>
          <h1 className="text-2xl font-semibold text-white">
            Calendario
          </h1>

          <p className="mt-2 text-zinc-400">
            Planifica, programa y controla tus publicaciones.
          </p>
        </div>

        <button
          type="button"
          className="
            inline-flex
            items-center
            gap-2
            rounded-xl
            bg-[#6000fc]
            px-4
            py-2.5
            text-sm
            font-medium
            text-white
            transition
            hover:bg-[#4b00cc]
          "
        >
          <Plus size={17} />
          Nueva publicación
        </button>

      </section>


      <section
        className="
          overflow-hidden
          rounded-2xl
          border
          border-white/10
          bg-zinc-950
        "
      >

        <div
          className="
            flex
            items-center
            justify-between
            border-b
            border-white/10
            px-6
            py-5
          "
        >

          <div className="flex items-center gap-3">

            <button
              type="button"
              onClick={previousMonth}
              aria-label="Mes anterior"
              className="
                rounded-lg
                border
                border-white/10
                p-2
                text-zinc-400
                transition
                hover:bg-white/5
                hover:text-white
              "
            >
              <ChevronLeft size={18} />
            </button>

            <button
              type="button"
              onClick={nextMonth}
              aria-label="Mes siguiente"
              className="
                rounded-lg
                border
                border-white/10
                p-2
                text-zinc-400
                transition
                hover:bg-white/5
                hover:text-white
              "
            >
              <ChevronRight size={18} />
            </button>

            <h2 className="ml-2 text-lg font-semibold capitalize text-white">
              {monthLabel}
            </h2>

          </div>

          <span className="text-sm text-zinc-500">
            {events.length} publicaciones
          </span>

        </div>


        <div className="grid grid-cols-7 border-b border-white/10">

          {[
            "Lun",
            "Mar",
            "Mié",
            "Jue",
            "Vie",
            "Sáb",
            "Dom",
          ].map((day) => (
            <div
              key={day}
              className="
                border-r
                border-white/10
                px-3
                py-3
                text-center
                text-xs
                font-medium
                uppercase
                tracking-wide
                text-zinc-500
                last:border-r-0
              "
            >
              {day}
            </div>
          ))}

        </div>


        <div className="grid grid-cols-7">

          {Array.from(
            { length: 35 },
            (_, index) => (
              <button
                key={index}
                type="button"
                className="
                  min-h-32
                  border-b
                  border-r
                  border-white/10
                  p-3
                  text-left
                  transition
                  hover:bg-white/[0.025]
                "
              >
                <span className="text-sm text-zinc-500">
                  {index + 1}
                </span>
              </button>
            )
          )}

        </div>

      </section>

    </div>
  );
}
