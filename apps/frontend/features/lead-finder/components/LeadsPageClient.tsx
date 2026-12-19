"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { AlertCircle, Sparkles } from "lucide-react";

import {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";
import type {
  Lead,
} from "@/core/domain/lead";
import type {
  Locale,
} from "@/core/i18n/config";
import type {
  LeadMetrics,
} from "@/features/lead-finder/types/lead-metrics.types";
import type {
  LeadFinderPageCopy,
} from "@/features/lead-finder/types/lead-finder-page-copy.types";
import type {
  LeadContextTab,
} from "@/features/lead-finder/types/lead-finder-page-copy.types";

import LeadContextPanel from "./LeadContextPanel";
import LeadMetricsOverview from "./LeadMetricsOverview";
import LeadResultsTable from "./LeadResultsTable";
import LeadToolbar from "./LeadToolbar";

interface LeadsPageClientProps {
  initialLeads: Lead[];
  metrics: LeadMetrics;
  workspaceId: string;
  locale: Locale;
  copy: LeadFinderPageCopy;
}

type ContextSheetStyle = CSSProperties & {
  "--lead-context-sheet-height": string;
};

export default function LeadsPageClient({
  initialLeads,
  metrics,
  workspaceId,
  locale,
  copy,
}: LeadsPageClientProps) {
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<LeadStatus | "">("");
  const [qualification, setQualification] =
    useState<LeadQualification | "">("");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<LeadContextTab>("overview");
  const [aiRequested, setAiRequested] = useState(false);
  const [contextSheetOpen, setContextSheetOpen] = useState(false);
  const [contextSheetHeight, setContextSheetHeight] = useState(50);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const skipInitialRequest = useRef(true);

  useEffect(() => {
    if (skipInitialRequest.current) {
      skipInitialRequest.current = false;
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      const params = new URLSearchParams();
      const trimmedSearch = search.trim();

      if (trimmedSearch) {
        params.set("search", trimmedSearch);
      }

      if (status) {
        params.set("status", status);
      }

      if (qualification) {
        params.set("qualification", qualification);
      }

      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/leads?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as {
          error?: unknown;
          leads?: unknown;
        };

        if (!response.ok) {
          throw new Error(
            typeof data.error === "string" ? data.error : copy.results.errorTitle
          );
        }

        if (!Array.isArray(data.leads)) {
          throw new Error(copy.results.errorTitle);
        }

        setLeads(data.leads as Lead[]);
      } catch (loadError) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          loadError instanceof Error
            ? loadError.message
            : copy.results.errorTitle
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [copy.results.errorTitle, qualification, reloadKey, search, status]);

  const selectedLead = selectedLeadId
    ? leads.find((lead) => lead.id === selectedLeadId) ?? null
    : null;

  function clearLeadSelection() {
    setSelectedLeadId(null);
    setActiveTab("overview");
    setAiRequested(false);
    setContextSheetOpen(false);
  }

  function handleSelectLead(leadId: string) {
    setSelectedLeadId(leadId);
    setActiveTab("overview");
    setAiRequested(false);
    setContextSheetOpen(false);
  }

  function handleAnalyzeLead(leadId: string) {
    setSelectedLeadId(leadId);
    setActiveTab("ai");
    setAiRequested(true);
    setContextSheetOpen(true);
  }

  function handleContextTabChange(tab: LeadContextTab) {
    setActiveTab(tab);
    if (tab === "ai") {
      setAiRequested(true);
      setContextSheetOpen(true);
    }
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setSelectedLeadId(null);
    setSelectedIds([]);
    setAiRequested(false);
    setContextSheetOpen(false);
  }

  function handleStatusChange(value: LeadStatus | "") {
    setStatus(value);
    setSelectedLeadId(null);
    setSelectedIds([]);
    setAiRequested(false);
    setContextSheetOpen(false);
  }

  function handleQualificationChange(value: LeadQualification | "") {
    setQualification(value);
    setSelectedLeadId(null);
    setSelectedIds([]);
    setAiRequested(false);
    setContextSheetOpen(false);
  }

  function handleToggleLead(leadId: string) {
    setSelectedIds((current) =>
      current.includes(leadId)
        ? current.filter((id) => id !== leadId)
        : [...current, leadId]
    );
  }

  function handleToggleAll(selected: boolean) {
    setSelectedIds(selected ? leads.map((lead) => lead.id) : []);
  }

  const hasActiveFilters = Boolean(
    search.trim() || status || qualification
  );
  const emptyMessage = hasActiveFilters
    ? copy.results.emptySearch
    : copy.results.empty;

  return (
    <main className="min-w-0 space-y-5">
      <div className={selectedLeadId && !contextSheetOpen ? "hidden lg:block" : "block"}>
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-violet-200/65">
                LeadGenPro
              </p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">
                {copy.header.title}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-5 text-zinc-400">
                {copy.header.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleContextTabChange("ai")}
              disabled={!selectedLeadId}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-violet-300/20 bg-violet-500/[0.08] px-3.5 text-sm font-medium text-violet-100 transition hover:border-violet-300/35 hover:bg-violet-500/[0.13] disabled:cursor-not-allowed disabled:opacity-40 xl:self-auto"
            >
              <Sparkles size={15} strokeWidth={1.7} />
              {copy.header.aiAction}
            </button>
          </div>

          <LeadToolbar
            search={search}
            onSearchChange={handleSearchChange}
            status={status}
            onStatusChange={handleStatusChange}
            qualification={qualification}
            onQualificationChange={handleQualificationChange}
            copy={copy}
          />
        </section>

        <div className="mt-4">
          <LeadMetricsOverview metrics={metrics} copy={copy.metrics} />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-rose-400/15 bg-rose-400/[0.04] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertCircle
              size={16}
              className="mt-0.5 shrink-0 text-rose-300/80"
            />
            <div
              className={
                selectedLeadId && !contextSheetOpen
                  ? "hidden min-w-0 lg:block"
                  : "min-w-0"
              }
            >
              <p className="text-sm font-medium text-white">
                {copy.results.errorTitle}
              </p>
              <p className="mt-1 break-words text-xs text-white/50">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="self-start rounded-md border border-white/10 px-3 py-1.5 text-xs text-white/70 transition hover:bg-white/[0.05] hover:text-white sm:self-auto"
          >
            {copy.results.retry}
          </button>
        </div>
      )}

      {selectedIds.length > 0 && !selectedLeadId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-white/[0.02] px-4 py-2.5">
          <p className="text-sm text-white/65">
            {selectedIds.length} {copy.results.selected}
          </p>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="text-xs text-white/50 transition hover:text-white"
          >
            {copy.results.clearSelection}
          </button>
        </div>
      )}

      <section
        className={`grid min-w-0 grid-cols-1 items-start gap-4 xl:gap-5 ${
          selectedLead
            ? "lg:grid-cols-[minmax(0,3fr)_minmax(320px,1fr)]"
            : ""
        }`}
      >
        <div className="min-w-0">
          <LeadResultsTable
            leads={leads}
            loading={loading}
            selectedLeadId={selectedLeadId}
            selectedIds={selectedIds}
            emptyMessage={emptyMessage}
            locale={locale}
            workspaceId={workspaceId}
            copy={copy}
            onSelectLead={handleSelectLead}
            onAiClick={handleAnalyzeLead}
            onToggleLead={handleToggleLead}
            onToggleAll={handleToggleAll}
          />
        </div>

        {selectedLead && (
          <div
            style={
              contextSheetOpen
                ? ({
                    "--lead-context-sheet-height": `${contextSheetHeight}vh`,
                  } as ContextSheetStyle)
                : undefined
            }
            className={
              contextSheetOpen
                ? "fixed inset-x-0 bottom-0 z-[60] h-[var(--lead-context-sheet-height)] min-w-0 lg:sticky lg:top-4 lg:inset-x-auto lg:bottom-auto lg:z-auto lg:h-auto"
                : "min-w-0 lg:sticky lg:top-4"
            }
          >
            <LeadContextPanel
              lead={selectedLead}
              workspaceId={workspaceId}
              locale={locale}
              copy={copy}
              activeTab={activeTab}
              aiRequested={aiRequested}
              responsiveSheet={contextSheetOpen}
              sheetHeight={contextSheetHeight}
              onSheetHeightChange={setContextSheetHeight}
              onTabChange={handleContextTabChange}
              onClose={clearLeadSelection}
            />
          </div>
        )}
      </section>
    </main>
  );
}
