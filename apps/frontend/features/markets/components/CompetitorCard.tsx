"use client";

import { TrendingUp, TrendingDown, ShieldCheck, Target } from "lucide-react";

import type { Competitor } from "@/features/markets/contracts/competitor.schema";

interface CompetitorCardProps {
  competitor: Competitor;
  highlight?: boolean;
}

export default function CompetitorCard({
  competitor,
  highlight = false,
}: CompetitorCardProps) {
  return (
    <div
      className={`
        rounded-xl
        border
        p-5
        transition-colors
        duration-200
        ${highlight
          ? "border-[#6000fc]/60 bg-[#6000fc]/[0.08]"
          : "border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
        }
      `}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
            Ficha de competidor
          </p>
          <h2 className="mt-1 text-lg font-semibold text-white truncate">
            {competitor.name}
          </h2>
          <p className="mt-1 text-sm text-zinc-400 truncate">
            {competitor.sector}
          </p>
        </div>
        <div className="flex items-center gap-1 text-xs">
          <ShieldCheck size={14} className="text-white/50" />
          <span className="text-zinc-500">
            v{competitor.version}
          </span>
        </div>
      </div>

      {competitor.website && (
        <div className="mb-4">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
            Sitio web
          </p>
          <a
            href={competitor.website}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-[#6000fc] underline underline-offset-4 hover:text-[#7020ff] break-all"
          >
            {competitor.website}
          </a>
        </div>
      )}

      <div className="space-y-3">
        {[
          { key: "positioning", label: "Posicionamiento", icon: Target },
          { key: "products_services", label: "Productos y servicios", icon: ShieldCheck },
          { key: "pricing", label: "Precios y condiciones", icon: TrendingUp },
          { key: "communication_strategy", label: "Estrategia de comunicación", icon: ShieldCheck },
          { key: "strengths", label: "Fortalezas", icon: TrendingUp },
          { key: "weaknesses", label: "Debilidades", icon: TrendingDown },
          { key: "differentiation", label: "Diferenciación", icon: Target },
          { key: "opportunities", label: "Oportunidades", icon: TrendingUp },
          { key: "threats", label: "Amenazas", icon: TrendingDown },
        ].map((field) => {
          const value = (competitor as any)[field.key];
          if (!value) return null;

          return (
            <div key={field.key} className="pt-3 border-t border-white/5 first:border-t-0">
              <div className="flex items-start gap-2 mb-1">
                <field.icon size={14} className="text-zinc-500 shrink-0" />
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                  {field.label}
                </p>
              </div>
              <p className="text-sm leading-6 text-white/80 whitespace-pre-wrap">
                {value}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
