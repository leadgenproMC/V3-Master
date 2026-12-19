"use client";

import { useRef, useState } from "react";
import type {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Globe2,
  Mail,
  MapPin,
  Phone,
  X,
} from "lucide-react";

import type {
  Lead,
} from "@/core/domain/lead";
import type {
  Locale,
} from "@/core/i18n/config";
import type {
  LeadFinderPageCopy,
} from "@/features/lead-finder/types/lead-finder-page-copy.types";
import type {
  LeadContextTab,
} from "@/features/lead-finder/types/lead-finder-page-copy.types";

import LeadFinderAIPanel from "./LeadFinderAIPanel";

interface LeadContextPanelProps {
  lead: Lead | null;
  workspaceId: string;
  locale: Locale;
  copy: LeadFinderPageCopy;
  activeTab: LeadContextTab;
  aiRequested: boolean;
  responsiveSheet?: boolean;
  sheetHeight?: number;
  onSheetHeightChange?: (height: number) => void;
  onTabChange: (tab: LeadContextTab) => void;
  onClose: () => void;
}

const MIN_SHEET_HEIGHT = 20;
const MAX_SHEET_HEIGHT = 90;

function formatDate(value: string, locale: Locale, fallback: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function getWebsiteUrl(value: string): string | null {
  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function DataField({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.08em] text-white/35">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-1.5 break-words text-sm text-white/75">{children}</div>
    </div>
  );
}

export default function LeadContextPanel({
  lead,
  workspaceId,
  locale,
  copy,
  activeTab,
  aiRequested,
  responsiveSheet = false,
  sheetHeight = 50,
  onSheetHeightChange,
  onTabChange,
  onClose,
}: LeadContextPanelProps) {
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [notesByLead, setNotesByLead] = useState<Record<string, string[]>>({});
  const dragStartRef = useRef<{ pointerY: number; height: number } | null>(null);

  if (!lead) {
    return (
      <aside className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#080611]/70 p-8 text-center lg:sticky lg:top-4">
        <Building2 size={22} strokeWidth={1.6} className="text-white/35" />
        <h2 className="mt-4 text-sm font-medium text-white">
          {copy.context.selectPromptTitle}
        </h2>
        <p className="mt-2 max-w-xs text-sm leading-5 text-white/45">
          {copy.context.selectPromptDescription}
        </p>
      </aside>
    );
  }

  const tabs: Array<{ id: LeadContextTab; label: string }> = [
    { id: "overview", label: copy.context.tabs.overview },
    { id: "analysis", label: copy.context.tabs.analysis },
    { id: "ai", label: copy.context.tabs.ai },
    { id: "activity", label: copy.context.tabs.activity },
    { id: "notes", label: copy.context.tabs.notes },
  ];

  const notes = notesByLead[lead.id] ?? [];
  const intelligence = lead.intelligence;
  const notProvided = copy.table.notProvided;
  const websiteUrl = lead.website ? getWebsiteUrl(lead.website) : null;
  const selectedLeadId = lead.id;
  const noteDraft = noteDrafts[selectedLeadId] ?? "";

  function handleSheetPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!responsiveSheet || !onSheetHeightChange) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartRef.current = {
      pointerY: event.clientY,
      height: sheetHeight,
    };
  }

  function handleSheetPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!responsiveSheet || !onSheetHeightChange || !dragStartRef.current) {
      return;
    }

    const viewportHeight = window.innerHeight;
    if (viewportHeight <= 0) {
      return;
    }

    const deltaY = event.clientY - dragStartRef.current.pointerY;
    const deltaVh = (deltaY / viewportHeight) * 100;
    onSheetHeightChange(
      Math.min(
        MAX_SHEET_HEIGHT,
        Math.max(MIN_SHEET_HEIGHT, dragStartRef.current.height - deltaVh)
      )
    );
  }

  function handleSheetPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragStartRef.current = null;
  }

  function handleSheetKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!responsiveSheet || !onSheetHeightChange) {
      return;
    }

    const direction =
      event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
    if (!direction) {
      return;
    }

    event.preventDefault();
    onSheetHeightChange(
      Math.min(
        MAX_SHEET_HEIGHT,
        Math.max(MIN_SHEET_HEIGHT, sheetHeight + direction * 5)
      )
    );
  }

  function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = noteDraft.trim();

    if (!note) {
      return;
    }

    setNotesByLead((current) => ({
      ...current,
      [selectedLeadId]: [...(current[selectedLeadId] ?? []), note],
    }));
    setNoteDrafts((current) => ({
      ...current,
      [selectedLeadId]: "",
    }));
  }

  function renderItems(items: string[], emptyText: string) {
    if (!items.length) {
      return <p className="text-sm text-white/40">{emptyText}</p>;
    }

    return (
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li
            key={`${item}-${index}`}
            className="border-l border-white/15 pl-3 text-sm leading-5 text-white/65"
          >
            {item}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <aside
      className={`flex min-w-0 flex-col overflow-hidden border border-white/[0.08] bg-[#080611]/95 shadow-2xl ${
        responsiveSheet
          ? "h-full min-h-0 rounded-t-2xl lg:min-h-[560px] lg:max-h-[calc(100vh-7rem)] lg:rounded-xl lg:bg-[#080611]/70 lg:shadow-none"
          : "min-h-[560px] rounded-xl bg-[#080611]/70 lg:max-h-[calc(100vh-7rem)]"
      }`}
    >
      {responsiveSheet && (
        <div
          role="separator"
          aria-label={copy.context.resizePanel}
          aria-orientation="horizontal"
          aria-valuemin={MIN_SHEET_HEIGHT}
          aria-valuemax={MAX_SHEET_HEIGHT}
          aria-valuenow={Math.round(sheetHeight)}
          tabIndex={0}
          onKeyDown={handleSheetKeyDown}
          onPointerDown={handleSheetPointerDown}
          onPointerMove={handleSheetPointerMove}
          onPointerUp={handleSheetPointerUp}
          onPointerCancel={handleSheetPointerUp}
          className="flex h-7 shrink-0 cursor-ns-resize touch-none items-center justify-center border-b border-white/10 lg:hidden"
        >
          <span className="h-1 w-12 rounded-full bg-white/20" />
        </div>
      )}

      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.07] px-4 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Building2 size={15} strokeWidth={1.7} className="shrink-0 text-violet-300" />
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/40">
              {copy.context.title}
            </p>
          </div>
          <h2 className="mt-2 truncate text-lg font-semibold text-white">
            {lead.companyName ?? notProvided}
          </h2>
          <p className="mt-1 truncate text-xs text-white/45">
            {lead.niche || notProvided}
            {lead.location ? ` · ${lead.location}` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={copy.context.close}
          className={`h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/45 transition hover:bg-white/[0.06] hover:text-white ${
            responsiveSheet ? "flex" : "hidden lg:flex"
          }`}
        >
          <X size={16} strokeWidth={1.7} />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.context.back}
          className={`h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs text-white/60 transition hover:bg-white/[0.06] hover:text-white ${
            responsiveSheet ? "hidden" : "flex lg:hidden"
          }`}
        >
          <ArrowLeft size={14} />
          {copy.context.back}
        </button>
      </header>

      <div
        role="tablist"
        aria-label={copy.context.title}
        className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/[0.07] px-3"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`lead-profile-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls="lead-profile-tab-panel"
            onClick={() => onTabChange(tab.id)}
            className={`shrink-0 border-b-2 px-2.5 py-3 text-xs transition ${
              activeTab === tab.id
                ? "border-violet-400 text-white"
                : "border-transparent text-white/45 hover:text-white/75"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id="lead-profile-tab-panel"
        role="tabpanel"
        aria-labelledby={`lead-profile-tab-${activeTab}`}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {activeTab === "overview" && (
          <div className="space-y-5 p-4">
            <p className="text-xs leading-5 text-white/40">
              {copy.context.recordNotice}
            </p>

            <section className="space-y-4 rounded-lg border border-white/[0.07] bg-white/[0.015] p-4">
              <h3 className="text-xs font-medium uppercase tracking-[0.1em] text-white/50">
                {copy.context.details}
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <DataField icon={<Globe2 size={13} />} label={copy.context.website}>
                  {lead.website ? (
                    websiteUrl ? (
                      <a
                        href={websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-violet-200 hover:text-violet-100"
                      >
                        {lead.website}
                      </a>
                    ) : (
                      lead.website
                    )
                  ) : notProvided}
                </DataField>
                <DataField icon={<Mail size={13} />} label={copy.context.email}>
                  {lead.email ? (
                    <a href={`mailto:${lead.email}`} className="break-all hover:text-white">
                      {lead.email}
                    </a>
                  ) : notProvided}
                </DataField>
                <DataField icon={<Phone size={13} />} label={copy.context.phone}>
                  {lead.phone ? (
                    <a href={`tel:${lead.phone}`} className="hover:text-white">
                      {lead.phone}
                    </a>
                  ) : notProvided}
                </DataField>
                <DataField icon={<MapPin size={13} />} label={copy.context.location}>
                  {lead.location || notProvided}
                </DataField>
                <DataField icon={<Building2 size={13} />} label={copy.context.sector}>
                  {lead.niche || notProvided}
                </DataField>
                <DataField icon={<CalendarDays size={13} />} label={copy.context.added}>
                  {formatDate(lead.createdAt, locale, notProvided)}
                </DataField>
              </div>
              <div className="grid gap-3 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-white/35">
                    {copy.context.status}
                  </p>
                  <p className="mt-1.5 text-sm text-white/75">
                    {copy.status[lead.status]}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-white/35">
                    {copy.context.qualification}
                  </p>
                  <p className="mt-1.5 text-sm text-white/75">
                    {copy.qualification[lead.qualification]}
                  </p>
                </div>
              </div>
            </section>

            <p className="rounded-lg bg-white/[0.025] px-3 py-2.5 text-xs leading-5 text-white/40">
              {copy.context.unavailableFields}
            </p>
            <p className="text-xs leading-5 text-white/35">
              {copy.context.readOnly}
            </p>
          </div>
        )}

        {activeTab === "analysis" && (
          <div className="space-y-5 p-4">
            <div>
              <h3 className="text-sm font-medium text-white">
                {copy.context.analysisTitle}
              </h3>
              <p className="mt-2 text-xs leading-5 text-white/40">
                {copy.context.analysisNotice}
              </p>
            </div>

            {!intelligence ? (
              <div className="rounded-lg border border-dashed border-white/10 p-4">
                <p className="text-sm text-white/55">{copy.context.noAnalysis}</p>
                <button
                  type="button"
                  onClick={() => onTabChange("ai")}
                  className="mt-4 rounded-lg border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-500/15"
                >
                  {copy.context.openAnalysis}
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <section>
                  <h4 className="mb-2 text-xs font-medium text-white/60">
                    {copy.ai.priority}
                  </h4>
                  <p className="text-sm text-white/65">
                    {intelligence.priority}
                  </p>
                </section>
                <section>
                  <h4 className="mb-2 text-xs font-medium text-white/60">
                    {copy.context.summary}
                  </h4>
                  <p className="text-sm leading-6 text-white/65">
                    {intelligence.summary}
                  </p>
                </section>
                <section>
                  <h4 className="mb-2 text-xs font-medium text-white/60">
                    {copy.context.claimsToVerify}
                  </h4>
                  {renderItems(intelligence.facts, copy.context.noClaims)}
                </section>
                <section>
                  <h4 className="mb-2 text-xs font-medium text-white/60">
                    {copy.context.signals}
                  </h4>
                  {renderItems(intelligence.signals, copy.context.noSignals)}
                </section>
                <section>
                  <h4 className="mb-2 text-xs font-medium text-white/60">
                    {copy.context.missingData}
                  </h4>
                  {renderItems(intelligence.missingData, copy.context.noMissingData)}
                </section>
                <section className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3">
                  <h4 className="text-xs font-medium text-white/60">
                    {copy.context.recommendedAction}
                  </h4>
                  <p className="mt-2 text-sm leading-5 text-white/60">
                    {intelligence.recommendedAction}
                  </p>
                  <h4 className="mt-4 text-xs font-medium text-white/60">
                    {copy.context.nextStep}
                  </h4>
                  <p className="mt-2 text-sm leading-5 text-white/60">
                    {intelligence.nextStep}
                  </p>
                </section>
              </div>
            )}
          </div>
        )}

        {aiRequested && (
          <div className={activeTab === "ai" ? "block" : "hidden"}>
            <LeadFinderAIPanel
              leadId={lead.id}
              workspaceId={workspaceId}
              copy={copy.ai}
            />
          </div>
        )}

        {activeTab === "activity" && (
          <div className="flex min-h-[280px] items-center justify-center p-6 text-center">
            <p className="max-w-xs text-sm leading-5 text-white/45">
              {copy.context.activityEmpty}
            </p>
          </div>
        )}

        {activeTab === "notes" && (
          <div className="space-y-4 p-4">
            <p className="text-xs leading-5 text-white/45">
              {copy.context.notesDescription}
            </p>
            <form onSubmit={addNote} className="space-y-2">
              <label className="sr-only" htmlFor={`lead-note-${lead.id}`}>
                {copy.context.notesPlaceholder}
              </label>
              <textarea
                id={`lead-note-${lead.id}`}
                value={noteDraft}
                onChange={(event) =>
                  setNoteDrafts((current) => ({
                    ...current,
                    [selectedLeadId]: event.target.value,
                  }))
                }
                placeholder={copy.context.notesPlaceholder}
                rows={3}
                className="w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-white/25"
              />
              <button
                type="submit"
                disabled={!noteDraft.trim()}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white/75 transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {copy.context.addNote}
              </button>
            </form>

            {notes.length > 0 ? (
              <ul className="space-y-2">
                {notes.map((note, index) => (
                  <li
                    key={`${lead.id}-note-${index}`}
                    className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-sm leading-5 text-white/65"
                  >
                    {note}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-white/35">{copy.context.notesEmpty}</p>
            )}

            <p className="border-t border-white/[0.07] pt-3 text-[11px] leading-5 text-white/35">
              {copy.context.notesLocalNotice}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
