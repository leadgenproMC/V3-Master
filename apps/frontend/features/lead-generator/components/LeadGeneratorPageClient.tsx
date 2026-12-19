"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

import CreditsCard from "@/features/lead-generator/components/CreditsCard";
import GeneratorLeadsHero from "@/features/lead-generator/components/GeneratorLeadsHero";
import LeadGeneratorAIPanel from "@/features/lead-generator/components/LeadGeneratorAIPanel";
import LeadGeneratorAITrigger from "@/features/lead-generator/components/LeadGeneratorAITrigger";
import LeadGeneratorPanel from "@/features/lead-generator/components/LeadGeneratorPanel";
import PanelLeads from "@/features/lead-generator/components/PanelLeads";
import LeadsGeneradosTable from "@/features/lead-generator/components/LeadsGeneradosTable";

import { useRealtimeCredits } from "@/core/credits/hooks/useRealtimeCredits";

import type { GeneratedLeadDTO } from "@/features/lead-generator/dto/generated-lead.dto";
import type { GeneratedLeadReadDTO } from "@/features/lead-generator/dto/generated-lead-read.dto";

interface LeadGeneratorPageClientProps {
  workspaceId: string;
  locale: string;
  dictionary: typeof import("@/core/i18n/dictionaries/es.json")["lead-generator"];
  leadsTotal: number;
  activeCampaignsCount: number;
  conversionRate: number;
}

export default function LeadGeneratorPageClient({
  workspaceId,
  locale,
  dictionary,
  leadsTotal,
  activeCampaignsCount,
  conversionRate,
}: LeadGeneratorPageClientProps) {
  const {
    personalBalance,
    workspaceBalance,
    organizationBalance,
    spendableBalance,
    initialCredits,
    promotionalCredits,
    dailyCreditsTotal,
    consumedCredits,
    refreshBalance,
  } = useRealtimeCredits(workspaceId);

  const [refreshKey, setRefreshKey] = useState(0);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiSheetHeight, setAiSheetHeight] = useState(50);
  const [panelLeadsOpen, setPanelLeadsOpen] = useState(false);
  const [panelLeads, setPanelLeads] = useState<GeneratedLeadReadDTO[]>([]);
  const [generatedLeadsInMemory, setGeneratedLeadsInMemory] = useState<GeneratedLeadDTO[]>([]);
  const [selectedProspectId, setSelectedProspectId] = useState<string | undefined>();
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handler = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (!workspaceId) {
      return;
    }
    const controller = new AbortController();
    async function loadPersistedGeneratedLeads() {
      try {
        const response = await fetch(
          `/api/leads/generated?workspaceId=${encodeURIComponent(workspaceId)}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!response.ok) {
          throw new Error(`GENERATED_LEADS_HTTP_${response.status}`);
        }
        const data = (await response.json()) as {
          ok?: boolean;
          leads?: GeneratedLeadReadDTO[];
        };
        if (!data.ok || !Array.isArray(data.leads)) {
          throw new Error("INVALID_GENERATED_LEADS_RESPONSE");
        }
        const mappedLeads: GeneratedLeadDTO[] = data.leads.map((lead) => ({
          companyName: lead.companyName ?? "",
          niche: lead.niche ?? "",
          location: lead.location ?? "",
          website: lead.website ?? "",
          email: lead.email ?? "",
          phone: lead.phone ?? "",
          name: lead.name ?? undefined,
          qualification: lead.qualification ?? undefined,
        }));
        setPanelLeads(data.leads);
        setGeneratedLeadsInMemory(mappedLeads);
      } catch (error) {
        if (
          error &&
          typeof error === "object" &&
          "name" in error &&
          error.name === "AbortError"
        ) {
          return;
        }
        console.error("Error cargando leads generados persistidos:", error);
      }
    }
    void loadPersistedGeneratedLeads();
    return () => controller.abort();
  }, [workspaceId, refreshKey]);
  const transitionDuration = reducedMotion ? "duration-0" : "duration-300";

  const panelLeadsContainerClass =
    "hidden lg:flex flex-col h-full min-h-[300px] border-l border-white/10 pl-6 pt-1";

  const mobileSheetClass =
    "fixed inset-x-0 bottom-0 z-50 overflow-hidden rounded-t-2xl border-t border-white/10 bg-[#030011] shadow-2xl lg:hidden";

  async function handleGenerationSuccess() {
    try {
      await refreshBalance();
    } catch {
      // Si falla el refresh de balance, igual forzamos la recarga de leads
    }
    setRefreshKey((current) => current + 1);
  }

  async function handleLeadsGenerated(leads: GeneratedLeadDTO[]) {
    setGeneratedLeadsInMemory(leads);
  }

  async function handleGenerationError(error: string) {
    console.error("Error de generación:", error);
  }

  const hasLeads = panelLeads.length > 0;

  return (
    <div className="min-h-0">
      <main className="min-w-0 space-y-6">
        {/* =====================================================
            HERO
            ===================================================== */}
        <GeneratorLeadsHero
          dictionary={dictionary.hero}
        />

        {/* =====================================================
            CONTENEDOR 1: MENÚ INTERIOR
            ===================================================== */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          <div className="col-span-full mb-1">
            <h2 className="text-xl font-semibold text-white">
              {dictionary.nav.sectionTitle}
            </h2>
            <p className="mt-1 text-sm leading-6 text-zinc-400">
              {dictionary.nav.sectionSubtitle}
            </p>
          </div>
          <Link
            href={`/${locale}/workspace/${workspaceId}/leads`}
            className="group rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6000FC]/40 hover:bg-[#6000FC]/[0.06]"
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors group-hover:text-[#6000FC]">
              {dictionary.nav.leadFinder}
            </p>
              <p className="mt-2 text-xl font-semibold text-white">
                {leadsTotal}
              </p>
              <p className="mt-0.5 text-[11px] text-white/40">
                {dictionary.nav.leadsInBase}
              </p>
          </Link>

          <Link
            href={`/${locale}/workspace/${workspaceId}/leads`}
            className="group rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0CB740]/40 hover:bg-[#0CB740]/[0.06]"
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors group-hover:text-[#0CB740]">
              {dictionary.nav.prospectWorkspaces}
            </p>
            <p className="mt-2 text-xl font-semibold text-white">
              {leadsTotal}
            </p>
            <p className="mt-0.5 text-[11px] text-white/40">
              {dictionary.nav.openProspectProfile}
            </p>
          </Link>
          <Link
            href={`/${locale}/workspace/${workspaceId}/marketing-approach`}
            className="group rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6000FC]/40 hover:bg-[#6000FC]/[0.06]"
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors group-hover:text-[#6000FC]">
              {dictionary.nav.mktApproach}
            </p>
            <p className="mt-2 text-xl font-semibold text-white">
            </p>
            <p className="mt-0.5 text-[11px] text-white/40">
              {dictionary.nav.mktApproachSubtitle}
            </p>
          </Link>

          <Link
            href={`/${locale}/workspace/${workspaceId}/prospect-workspaces`}
            className="group rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0CB740]/40 hover:bg-[#0CB740]/[0.06]"
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors group-hover:text-[#0CB740]">
              {dictionary.nav.prospectWorkspaceName}
            </p>
            <p className="mt-0.5 text-[11px] text-white/40">
              {dictionary.nav.prospectWorkspaces}
            </p>
          </Link>

          <Link
            href={`/${locale}/workspace/${workspaceId}/workspace-editor`}
            className="group rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6000FC]/40 hover:bg-[#6000FC]/[0.06]"
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors group-hover:text-[#6000FC]">
              {dictionary.nav.workspaceEditor}
            </p>
            <p className="mt-2 text-xl font-semibold text-white">
              Editor
            </p>
            <p className="mt-0.5 text-[11px] text-white/40">
              {dictionary.nav.buildStrategy}
            </p>
          </Link>

          <Link
            href={`/${locale}/workspace/${workspaceId}/campaign`}
            className="group rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0CB740]/40 hover:bg-[#0CB740]/[0.06]"
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors group-hover:text-[#0CB740]">
              {dictionary.nav.campaigns}
            </p>
            <p className="mt-2 text-xl font-semibold text-white">
                {activeCampaignsCount}
            </p>
            <p className="mt-0.5 text-[11px] text-white/40">
              {dictionary.nav.activeNow}
            </p>
          </Link>

          <Link
            href={`/${locale}/workspace/${workspaceId}/analytics`}
            className="group rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6000FC]/40 hover:bg-[#6000FC]/[0.06]"
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors group-hover:text-[#6000FC]">
              {dictionary.nav.conversion}
            </p>
              <p className="mt-2 text-xl font-semibold text-white">
                ${conversionRate}%
              </p>
            <p className="mt-0.5 text-[11px] text-white/40">
              {dictionary.nav.performance}
            </p>
          </Link>
        </section>

        {/* =====================================================
              CONTENEDOR 2: CRÉDITOS
            ===================================================== */}
        <section
          className="
            rounded-lg
            border
            border-white/10
            bg-white/[0.025]
            p-4 sm:p-6
          "
        >
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-white">
              {dictionary.credits.title}
            </h2>

            <p className="mt-2 text-sm text-zinc-400">
              {dictionary.credits.subtitle}
            </p>
          </div>

          <CreditsCard
            dictionary={dictionary.credits}
            initialCredits={initialCredits}
            dailyCredits={dailyCreditsTotal ?? 0}
            promotionalCredits={promotionalCredits}
            balance={spendableBalance ?? 0}
            consumedCredits={consumedCredits ?? 0}
          />
        </section>

        {/* =====================================================
            CONTENEDOR 3: GENERAR LEADS
            Fuera del grid de distribución IA. Siempre ocupa el ancho completo.
            ===================================================== */}
        <section
          className="
            rounded-lg
            border
            border-white/10
            bg-white/[0.025]
            p-4 sm:p-6
            min-w-0
          "
        >
          <div className="mb-6 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-white">
                {dictionary.panel.sectionTitle}
              </h2>
              <p className="mt-1 text-sm leading-6 text-zinc-400">
                {dictionary.panel.sectionSubtitle}
              </p>
            </div>

            <div className="shrink-0">
              <LeadGeneratorAITrigger
                open={aiOpen}
                onClick={() => setAiOpen((current) => !current)}
                dictionary={dictionary.ai}
              />
            </div>
          </div>

          <LeadGeneratorPanel
            workspaceId={workspaceId}
            locale={locale}
            personalBalance={personalBalance ?? 0}
            workspaceBalance={workspaceBalance ?? 0}
            organizationBalance={organizationBalance ?? 0}
            onSuccess={handleGenerationSuccess}
            onCreditsRefresh={refreshBalance}
            onLeadsGenerated={handleLeadsGenerated}
            onGenerationError={handleGenerationError}
            dictionary={dictionary.panel}
          />
        </section>

        {/* =====================================================
            CONTENEDOR 4 + PANEL IA: ÁREA DE TRABAJO (solo Desktop)
            ZONA 2: Contenedor 4 (Leads Generados) + Panel IA conversacional.
            El Contenedor 3 (GENERAR LEADS) permanece fuera de este área.
            Padre: flex-row (solo lg).
            - IA cerrada: Contenedor 4 = flex-1 (100 %), IA = flex-0 w-0 (sin ancho)
            - IA abierta:  Contenedor 4 = flex-3 (75 %), IA = flex-1 (25 %)
            Animación: width 300 ms ease-in-out. El panel IA permanece montado
            siempre (estado de conversación conservado); cerrado usa opacity-0 +
            pointer-events-none para ser ininteractivo e invisible.
            ===================================================== */}
        <section
          className={
            "grid w-full min-w-0 grid-cols-1 h-full transition-[grid-template-columns,gap] ease-in-out " +
            transitionDuration
          }
          style={{
            gridTemplateColumns: aiOpen
              ? "minmax(0, 3fr) minmax(0, 1fr)"
              : "minmax(0, 1fr) minmax(0, 0fr)",
            gap: aiOpen ? "1rem" : "0rem",
          }}
        >
          {/* Contenedor 4: Leads Generados (tabla) */}
          <section
            className={
              "rounded-lg border border-white/10 bg-[#080611]/70 p-4 sm:p-6 min-w-0 overflow-hidden shrink-0 transition-all ease-in-out " +
              transitionDuration +
              " lg:flex-" +
              (aiOpen ? "3" : "1")
            }
          >
            <div className="mb-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-4">
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {dictionary.generated.sectionTitle}
                </h2>
                <p className="mt-1 text-sm leading-6 text-zinc-400">
                  {dictionary.generated.subtitle}
                </p>
              </div>
              {panelLeads.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPanelLeadsOpen(true)}
                  className="
                    inline-flex
                    items-center
                    gap-2
                    rounded-xl
                    border
                    border-white/10
                    bg-white/[0.025]
                    px-4
                    py-3
                    text-sm
                    font-semibold
                    text-white
                    transition-all
                    duration-200
                    hover:bg-white/[0.05]
                    hover:border-[#6000FC]/40
                  "
                >
                  Ver prospectos
                </button>
              )}
            </div>
            <LeadsGeneradosTable
              leads={generatedLeadsInMemory}
              locale={locale}
              dictionary={dictionary.generated ?? dictionary}
            />
            <div className="mt-6 flex justify-center">
              <Link
                href={`/${locale}/workspace/${workspaceId}/leads`}
                className="
                  inline-flex
                  items-center
                  gap-2
                  rounded-xl
                  border
                  border-white/10
                  bg-white/[0.025]
                  px-4
                  py-3
                  text-sm
                  font-semibold
                  text-white
                  transition-all
                  duration-200
                  hover:bg-white/[0.05]
                  hover:border-[#6000FC]/40
                "
              >
                {dictionary.generated?.viewGeneratedLeads ?? "Ver Leads generados"}
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M13 7l5 5m0 0l-5 5m5-5H6"
                  />
                </svg>
              </Link>
            </div>
          </section>

          {/* Panel IA: siempre montado para conservar la conversación;
              cerrado = flex-0 w-0 opacity-0 pointer-events-none (sin ancho visual);
              abierto = flex-1 opacity-100 pointer-events-auto (25 %) */}
          <aside
            className={
              "hidden lg:block w-full min-w-0 overflow-hidden rounded-xl bg-[#030011] transition-opacity ease-in-out " +
              transitionDuration +
              (aiOpen
                ? " min-h-[300px] border border-white/10 shadow-2xl opacity-100 pointer-events-auto"
                : " min-h-0 border-0 opacity-0 pointer-events-none")
            }
          >
            <LeadGeneratorAIPanel
              workspaceId={workspaceId}
              prospectId={selectedProspectId}
              onClose={() => setAiOpen(false)}
              dictionary={dictionary.ai}
            />
          </aside>
        </section>

        {/* =====================================================
            TABLET / MOBILE: IA panel como sheet desde abajo
            Página principal con scroll infinito debajo.
            Icono X para cerrar y volver a posición inicial.
            ===================================================== */}
        {aiOpen && (
          <div
            className={mobileSheetClass}
            style={{
              height: `${aiSheetHeight}vh`,
            }}
          >
            <LeadGeneratorAIPanel
              workspaceId={workspaceId}
              prospectId={selectedProspectId}
              onClose={() => setAiOpen(false)}
              responsiveSheet
              sheetHeight={aiSheetHeight}
              onSheetHeightChange={setAiSheetHeight}
              dictionary={dictionary.ai}
            />
          </div>
        )}
      </main>

      {panelLeadsOpen && (
        <PanelLeads
          leads={panelLeads}
          locale={locale}
          dictionary={dictionary.generated ?? dictionary}
          onViewProfile={(leadId) => {
            setSelectedProspectId(leadId);
            setPanelLeadsOpen(false);
          }}
          onClose={() => setPanelLeadsOpen(false)}
          mode="sheet"
        />
      )}
    </div>
  );
}

