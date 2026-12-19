"use client";

import { WalletCards } from "lucide-react";

interface DashboardHeaderProps {
  workspaceId: string;
  locale: string;
  summary: any;
  billing?: {
    plan: string;
    features: string[];
    credits: number;
  };
}

export function DashboardHeader({
  workspaceId,
  locale,
  summary,
  billing,
}: DashboardHeaderProps) {
  const isEnglish = locale.toLowerCase().startsWith("en");

  const copy = isEnglish ? {
    title: "Workspace overview",
    subtitle: "Activity, research, and upcoming commitments.",
    credits: "Workspace credits",
  } : {
    title: "Resumen del workspace",
    subtitle: "Actividad, investigaciones y próximos compromisos.",
    credits: "Créditos del workspace",
  };

  const planLabels: Record<string, { es: string; en: string }> = {
    free: { es: "Gratis", en: "Free" },
    pro: { es: "Pro", en: "Pro" },
    premium: { es: "Premium", en: "Premium" },
  };

  const planName =
    billing?.plan
      ? (isEnglish
        ? planLabels[billing.plan as keyof typeof planLabels]?.en
        : planLabels[billing.plan as keyof typeof planLabels]?.es)
      : "";

  return (
    <header className="border-b border-white/10 pb-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">Dashboard</p>
          <h1 className="mt-1 text-2xl font-semibold">{copy.title}</h1>
          <p className="mt-2 text-sm text-white/50">{copy.subtitle}</p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2">
          <div className="flex items-center gap-2">
            <WalletCards size={14} className="text-zinc-400" />
            <span className="text-xs font-medium text-zinc-300 uppercase tracking-[0.1em]">{planName || "—"}</span>
          </div>
          <div className="flex items-center gap-2 px-2 py-1 rounded bg-white/[0.05]">
            <span className="text-xs font-medium text-[#6000FC]">{billing?.credits ?? summary.credits.status === "available" ? summary.credits.data : 0}</span>
            <span className="text-[10px] text-white/40">{copy.credits.toLowerCase()}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
