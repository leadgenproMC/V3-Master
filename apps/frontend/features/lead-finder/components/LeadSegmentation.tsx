"use client";

import {
  SlidersHorizontal,
  Tag,
  MapPin,
  Building2,
} from "lucide-react";

export default function LeadSegmentation() {
  return (
    <section className="rounded-xl border border-white/10 bg-white/5 p-5">
      <div className="flex items-center gap-2">
        <SlidersHorizontal
          size={17}
          strokeWidth={1.5}
          className="text-white/60"
        />

        <h2 className="text-sm font-medium text-white">
          Segmentación
        </h2>
      </div>

      <p className="mt-2 text-xs leading-5 text-white/50">
        Organiza y filtra tus prospectos por los criterios que más importan.
      </p>

      <div className="mt-4 space-y-2">
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-left text-xs text-white/65 transition hover:border-white/20 hover:text-white"
        >
          <Tag size={15} strokeWidth={1.5} />
          Prioridad
        </button>

        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-left text-xs text-white/65 transition hover:border-white/20 hover:text-white"
        >
          <Building2 size={15} strokeWidth={1.5} />
          Categoría
        </button>

        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-left text-xs text-white/65 transition hover:border-white/20 hover:text-white"
        >
          <MapPin size={15} strokeWidth={1.5} />
          Ubicación
        </button>
      </div>
    </section>
  );
}
