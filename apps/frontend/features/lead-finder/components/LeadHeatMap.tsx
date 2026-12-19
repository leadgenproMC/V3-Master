"use client";

export default function LeadHeatMap() {
  return (
    <section className="rounded-xl border border-white/10 bg-white/5 p-4">
      <h2 className="text-sm font-semibold text-white">
        Mapa de calor
      </h2>

      <p className="mt-1 text-xs text-white/50">
        Visualiza dónde aparecen las mejores oportunidades.
      </p>

      <div className="mt-3 flex h-20 items-center justify-center rounded-lg border border-white/10 bg-black/20">
        <span className="text-xs text-white/40">
          Próximamente
        </span>
      </div>
    </section>
  );
}