"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, ShieldCheck, BarChart3, Target } from "lucide-react";

import ReportsList from "@/features/markets/components/ReportsList";
import ReportForm from "@/features/markets/components/ReportForm";
import ReportCard from "@/features/markets/components/ReportCard";
import type { MarketIntelligenceReport } from "@/features/markets/contracts/report.schema";

interface ReportsPageClientProps {
  workspaceId: string;
  userId: string;
}

export default function ReportsPageClient({
  workspaceId,
  userId,
}: ReportsPageClientProps) {
  const [reports, setReports] = useState<MarketIntelligenceReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [openForm, setOpenForm] = useState(false);
  const [editingReport, setEditingReport] = useState<
    MarketIntelligenceReport | null
  >(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    loadReports();
  }, [workspaceId]);

  async function loadReports() {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/markets/reports?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudieron cargar los informes.");
      }

      const data = await response.json();
      setReports(data.reports ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete(report: MarketIntelligenceReport) {
    if (
      !window.confirm(
        `¿Eliminar el informe "${report.title}"?`
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/markets/reports/${encodeURIComponent(report.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudo eliminar el informe.");
      }

      setReports((current) =>
        current.filter((r) => r.id !== report.id)
      );
      setHighlightedId(
        highlightedId === report.id ? null : highlightedId
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    }
  }

  function handleSave(savedReport: MarketIntelligenceReport) {
    setReports((current) => {
      const exists = current.some((r) => r.id === savedReport.id);
      if (exists) {
        return current.map((r) =>
          r.id === savedReport.id ? savedReport : r
        );
      }
      return [savedReport, ...current];
    });
    setOpenForm(false);
    setEditingReport(null);
  }

  const highlightedReport = reports.find(
    (r) => r.id === highlightedId
  );

  return (
    <div className="min-h-full text-white">
      <div className="mx-auto w-full max-w-7xl space-y-6 pb-10">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href={`/es/workspace/${workspaceId}/markets`}
              className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
            >
              <ArrowLeft size={15} />
              Volver a Mercados
            </Link>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              Informes de inteligencia
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
              Genera informes de mercado, sectoriales, de competencia y
              estratégicos para respaldar decisiones de negocio.
            </p>
          </div>
          <button
            onClick={() => {
              setEditingReport(null);
              setOpenForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6000fc] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7020ff]"
          >
            <Plus size={16} />
            Nuevo informe
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-sm text-rose-200">{error}</p>
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-white">
                Biblioteca de informes
              </h2>
              <p className="text-sm text-zinc-400">
                Consulta, edita y gestiona tus informes de inteligencia de mercado.
              </p>
            </div>
          </div>

          {isLoading ? (
            <p className="text-sm text-zinc-400 italic">
              Cargando informes…
            </p>
          ) : (
            <>
              {highlightedReport && (
                <div className="mb-6 p-6 rounded-xl border border-[#6000fc]/30 bg-[#6000fc]/[0.05]">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#6000fc]">
                        Informe seleccionado
                      </h3>
                      <h2 className="mt-1 text-lg font-semibold text-white">
                        {highlightedReport.title}
                      </h2>
                    </div>
                    <button
                      onClick={() => setHighlightedId(null)}
                      className="
                        flex
                        items-center
                        gap-2
                        rounded-lg
                        border
                        border-white/10
                        px-3
                        py-2
                        text-xs
                        text-zinc-500
                        transition
                        hover:bg-white/5
                        hover:text-white
                      "
                    >
                      <span className="text-[10px]">×</span>
                      Deseleccionar
                    </button>
                  </div>
                  <ReportCard
                    report={highlightedReport}
                    highlight
                  />
                </div>
              )}

              <ReportsList
                reports={reports}
                onReportSelect={(report) => {
                  setEditingReport(report);
                  setHighlightedId(report.id);
                  setOpenForm(true);
                }}
                onDelete={handleDelete}
              />

              <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    icon: BarChart3,
                    label: "Informes de mercado",
                    count: reports.filter(
                      (r) => r.report_type === "market"
                    ).length,
                  },
                  {
                    icon: Target,
                    label: "Informes sectoriales",
                    count: reports.filter(
                      (r) => r.report_type === "sector"
                    ).length,
                  },
                  {
                    icon: ShieldCheck,
                    label: "Informes de competencia",
                    count: reports.filter(
                      (r) => r.report_type === "competition"
                    ).length,
                  },
                  {
                    icon: Plus,
                    label: "Total informes",
                    count: reports.length,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="
                      rounded-xl
                      border
                      border-white/10
                      bg-white/[0.025]
                      p-4
                    "
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <item.icon size={16} className="text-[#6000fc]" />
                      <p className="text-xs text-zinc-400 uppercase tracking-wider">
                        {item.label}
                      </p>
                    </div>
                    <p className="text-2xl font-semibold text-white">
                      {item.count}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {openForm && (
          <ReportForm
            report={editingReport ?? undefined}
            workspaceId={workspaceId}
            userId={userId}
            onSave={handleSave}
            onClose={() => {
              setOpenForm(false);
              setEditingReport(null);
            }}
          />
        )}
      </div>
    </div>
  );
}
