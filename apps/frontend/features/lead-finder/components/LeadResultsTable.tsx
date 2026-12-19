"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Sparkles,
} from "lucide-react";

import {
  LeadStatus,
} from "@/core/domain/lead";
import type {
  Lead,
} from "@/core/domain/lead";
import type {
  Locale,
} from "@/core/i18n/config";
import type {
  LeadFinderPageCopy,
} from "@/features/lead-finder/types/lead-finder-page-copy.types";
import PerfilDelProspectoButton from "./PerfilDelProspectoButton";

type LeadSort = "newest" | "oldest" | "company" | "priority";

interface LeadResultsTableProps {
  leads: Lead[];
  loading: boolean;
  selectedLeadId: string | null;
  selectedIds: string[];
  emptyMessage: string;
  locale: Locale;
  workspaceId: string;
  copy: LeadFinderPageCopy;
  onSelectLead: (leadId: string) => void;
  onAiClick: (leadId: string) => void;
  onToggleLead: (leadId: string) => void;
  onToggleAll: (selected: boolean) => void;
}

const PRIORITY_ORDER: Record<string, number> = {
  "Alta oportunidad": 4,
  Oportunidad: 3,
  "Por revisar": 2,
  Baja: 1,
  pending: 0,
};

const STATUS_STYLES: Record<LeadStatus, string> = {
  [LeadStatus.NEW]: "border-sky-400/20 bg-sky-400/10 text-sky-200",
  [LeadStatus.CONTACTED]: "border-violet-400/20 bg-violet-400/10 text-violet-200",
  [LeadStatus.QUALIFIED]: "border-emerald-400/20 bg-emerald-400/10 text-emerald-200",
  [LeadStatus.WON]: "border-emerald-400/20 bg-emerald-400/10 text-emerald-200",
  [LeadStatus.LOST]: "border-zinc-400/20 bg-zinc-400/10 text-zinc-300",
};

function getWebsiteUrl(value: string | null): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function formatDate(value: string, locale: Locale, fallback: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export default function LeadResultsTable({
  leads,
  loading,
  selectedLeadId,
  selectedIds,
  emptyMessage,
  locale,
  workspaceId,
  copy,
  onSelectLead,
  onAiClick,
  onToggleLead,
  onToggleAll,
}: LeadResultsTableProps) {
  const [sort, setSort] = useState<LeadSort>("newest");
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);
  const [hoveredLeadId, setHoveredLeadId] = useState<string | null>(null);

  const sortedLeads = useMemo(() => {
    return [...leads].sort((a, b) => {
      if (sort === "company") {
        return (a.companyName ?? "").localeCompare(
          b.companyName ?? "",
          locale
        );
      }

      if (sort === "priority") {
        const priorityA =
          PRIORITY_ORDER[a.intelligence?.priority ?? a.qualification] ?? 0;
        const priorityB =
          PRIORITY_ORDER[b.intelligence?.priority ?? b.qualification] ?? 0;
        return priorityB - priorityA;
      }

      const dateA = Date.parse(a.createdAt);
      const dateB = Date.parse(b.createdAt);
      const safeDateA = Number.isNaN(dateA) ? 0 : dateA;
      const safeDateB = Number.isNaN(dateB) ? 0 : dateB;
      return sort === "newest" ? safeDateB - safeDateA : safeDateA - safeDateB;
    });
  }, [leads, locale, sort]);

  const allSelected =
    leads.length > 0 && leads.every((lead) => selectedIds.includes(lead.id));
  const activeLeadId = hoveredLeadId ?? expandedLeadId;

  return (
    <section className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            {copy.results.title}
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-white/40">
            {copy.results.description}
          </p>
          <p className="mt-1 text-xs text-white/45">
            {leads.length.toLocaleString(locale)} {copy.results.count}
            {loading ? ` · ${copy.results.loading}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-white/45">
            <span>{copy.results.sortLabel}</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as LeadSort)}
              className="h-9 rounded-lg border border-white/10 bg-[#090713] px-2.5 text-white/75 outline-none focus:border-white/25"
            >
              <option value="newest">{copy.results.newest}</option>
              <option value="oldest">{copy.results.oldest}</option>
              <option value="company">{copy.results.company}</option>
              <option value="priority">{copy.results.priority}</option>
            </select>
          </label>
        </div>
      </div>

      {leads.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.015] px-5 py-12 text-center">
          <p className="text-sm text-white/60">
            {loading ? copy.results.loading : emptyMessage}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <label className="flex w-fit items-center gap-2 pb-1 text-xs text-white/45">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(event) => onToggleAll(event.target.checked)}
              aria-label={copy.table.selectAll}
              className="h-4 w-4 accent-violet-500"
            />
            <span>{copy.table.selectAll}</span>
          </label>

          {sortedLeads.map((lead) => {
            const isSelected = selectedLeadId === lead.id;
            const isExpanded = activeLeadId === lead.id;
            const websiteUrl = lead.website
              ? getWebsiteUrl(lead.website)
              : null;
            const companyName =
              lead.companyName ?? copy.table.notProvided;
            const detailsId = `saved-prospect-details-${lead.id}`;

            return (
              <article
                key={lead.id}
                onMouseEnter={() => setHoveredLeadId(lead.id)}
                onMouseLeave={() =>
                  setHoveredLeadId((current) =>
                    current === lead.id ? null : current
                  )
                }
                className={`overflow-hidden rounded-xl border bg-[#080611]/70 transition-colors duration-200 ${
                  isSelected
                    ? "border-violet-400/25 bg-violet-500/[0.05]"
                    : "border-white/[0.08] hover:border-violet-300/20"
                }`}
              >
                <div className="flex items-start gap-3 px-3 py-3.5 sm:px-4">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(lead.id)}
                    onChange={() => onToggleLead(lead.id)}
                    aria-label={`${copy.table.selectLead}: ${companyName}`}
                    className="mt-1 h-4 w-4 shrink-0 accent-violet-500"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead.id)}
                          aria-current={isSelected ? "true" : undefined}
                          className="block max-w-full truncate text-left text-sm font-medium text-white/85 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
                        >
                          {companyName}
                        </button>
                        <p className="mt-1 truncate text-xs text-white/40">
                          {lead.niche || copy.table.notProvided}
                          {lead.location ? ` · ${lead.location}` : ""}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={detailsId}
                        aria-label={`${isExpanded ? copy.table.collapseLead : copy.table.expandLead}: ${companyName}`}
                        onClick={() =>
                          setExpandedLeadId((current) =>
                            current === lead.id ? null : lead.id
                          )
                        }
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] text-white/45 transition hover:border-violet-300/25 hover:bg-violet-500/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
                      >
                        <ChevronDown
                          size={15}
                          className={`transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] ${
                          STATUS_STYLES[lead.status]
                        }`}
                      >
                        {copy.status[lead.status]}
                      </span>
                      <span className="inline-flex whitespace-nowrap rounded-full border border-white/[0.08] bg-white/[0.025] px-2 py-0.5 text-[10px] text-white/55">
                        {copy.qualification[lead.qualification]}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  id={detailsId}
                  aria-hidden={!isExpanded}
                  inert={!isExpanded}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    isExpanded
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="border-t border-white/[0.07] bg-white/[0.015] px-4 py-4">
                      <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                        <div className="min-w-0">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-white/35">
                            <ExternalLink size={11} />
                            {copy.table.website}
                          </dt>
                          <dd className="mt-1 break-all text-xs text-white/65">
                            {lead.website ? (
                              websiteUrl ? (
                                <a
                                  href={websiteUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="hover:text-violet-200"
                                >
                                  {lead.website}
                                </a>
                              ) : (
                                lead.website
                              )
                            ) : (
                              copy.table.notProvided
                            )}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-white/35">
                            <Mail size={11} />
                            {copy.table.email}
                          </dt>
                          <dd className="mt-1 break-all text-xs text-white/65">
                            {lead.email ? (
                              <a
                                href={`mailto:${lead.email}`}
                                className="hover:text-violet-200"
                              >
                                {lead.email}
                              </a>
                            ) : (
                              copy.table.notProvided
                            )}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-white/35">
                            <Phone size={11} />
                            {copy.table.phone}
                          </dt>
                          <dd className="mt-1 break-all text-xs text-white/65">
                            {lead.phone ? (
                              <a
                                href={`tel:${lead.phone}`}
                                className="hover:text-violet-200"
                              >
                                {lead.phone}
                              </a>
                            ) : (
                              copy.table.notProvided
                            )}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-white/35">
                            <MapPin size={11} />
                            {copy.table.location}
                          </dt>
                          <dd className="mt-1 break-words text-xs text-white/65">
                            {lead.location || copy.table.notProvided}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-[10px] uppercase tracking-[0.08em] text-white/35">
                            {copy.table.sector}
                          </dt>
                          <dd className="mt-1 break-words text-xs text-white/65">
                            {lead.niche || copy.table.notProvided}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-white/35">
                            <CalendarDays size={11} />
                            {copy.table.added}
                          </dt>
                          <dd className="mt-1 text-xs text-white/65">
                            {formatDate(
                              lead.createdAt,
                              locale,
                              copy.table.notProvided
                            )}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
                        <button
                          type="button"
                          onClick={() => onAiClick(lead.id)}
                          aria-label={`${copy.table.analyze}: ${companyName}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-violet-300/20 bg-violet-500/[0.08] px-3 text-xs font-medium text-violet-100 transition hover:border-violet-300/35 hover:bg-violet-500/[0.14] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
                        >
                          <Sparkles size={13} strokeWidth={1.7} />
                          {copy.context.tabs.ai}
                        </button>
                        <PerfilDelProspectoButton
                          leadId={lead.id}
                          locale={locale}
                          workspaceId={workspaceId}
                          label={copy.table.viewProfile}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
