"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CircleDot,
  Lightbulb,
  Loader2,
  Sparkles,
} from "lucide-react";

import type {
  AnalyzeLeadResult,
} from "@/features/lead-finder/dto/analyze-lead.dto";
import type {
  LeadFinderPageCopy,
} from "@/features/lead-finder/types/lead-finder-page-copy.types";

interface LeadFinderAIPanelProps {
  leadId: string | null;
  workspaceId: string;
  copy: LeadFinderPageCopy["ai"];
}

export default function LeadFinderAIPanel({
  leadId,
  workspaceId,
  copy,
}: LeadFinderAIPanelProps) {
  const [intelligence, setIntelligence] =
    useState<AnalyzeLeadResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    if (!leadId) {
      return;
    }

    const controller = new AbortController();

    async function loadIntelligence() {
      setLoading(true);
      setError(null);
      setIntelligence(null);

      try {
        const response = await fetch(`/api/leads/${leadId}/intelligence`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ workspaceId }),
          signal: controller.signal,
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error ?? copy.errorTitle);
        }

        if (!data?.intelligence) {
          throw new Error(copy.errorTitle);
        }

        setIntelligence(data.intelligence);
      } catch (analysisError) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          analysisError instanceof Error
            ? analysisError.message
            : copy.errorTitle
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadIntelligence();

    return () => controller.abort();
  }, [copy.errorTitle, leadId, requestKey, workspaceId]);

  function renderList(items: string[], emptyText: string) {
    if (!items.length) {
      return <p className="text-sm leading-5 text-white/40">{emptyText}</p>;
    }

    return (
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li key={`${item}-${index}`} className="flex items-start gap-2.5">
            <CircleDot
              size={12}
              strokeWidth={1.7}
              className="mt-1 shrink-0 text-zinc-500"
            />
            <span className="min-w-0 text-sm leading-5 text-white/65">
              {item}
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (!leadId) {
    return (
      <div className="flex min-h-[300px] items-center justify-center p-6 text-center">
        <div className="max-w-sm">
          <Sparkles size={22} strokeWidth={1.6} className="mx-auto text-zinc-500" />
          <h3 className="mt-4 text-sm font-medium text-white">
            {copy.selectTitle}
          </h3>
          <p className="mt-2 text-sm leading-5 text-white/40">
            {copy.selectDescription}
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center p-6 text-center">
        <div>
          <Loader2
            size={22}
            strokeWidth={1.7}
            className="mx-auto animate-spin text-zinc-400"
          />
          <p className="mt-4 text-sm text-white/60">{copy.loading}</p>
          <p className="mt-1 text-xs text-white/35">
            {copy.loadingDescription}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4" role="alert">
        <div className="rounded-lg border border-rose-400/15 bg-rose-400/[0.04] p-4">
          <div className="flex items-start gap-3">
            <AlertCircle
              size={16}
              strokeWidth={1.7}
              className="mt-0.5 shrink-0 text-rose-300/80"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">{copy.errorTitle}</p>
              <p className="mt-2 break-words text-sm leading-5 text-white/50">
                {error}
              </p>
                <button
                  type="button"
                  onClick={() => setRequestKey((current) => current + 1)}
                  className="mt-3 rounded-md border border-white/10 px-3 py-1.5 text-xs text-white/70 transition hover:bg-white/[0.05] hover:text-white"
                >
                  {copy.retry}
                </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!intelligence) {
    return null;
  }

  return (
    <div className="space-y-5 p-4">
      <h3 className="text-sm font-medium text-white">{copy.title}</h3>
      <p className="text-xs leading-5 text-white/40">{copy.description}</p>

      <section>
        <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/35">
          {copy.summary}
        </p>
        <p className="mt-2 text-sm leading-6 text-white/70">
          {intelligence.summary}
        </p>
      </section>

      <section className="flex items-center justify-between gap-4 rounded-lg border border-white/[0.08] bg-white/[0.02] px-4 py-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.12em] text-white/35">
            {copy.priority}
          </p>
          <p className="mt-1 text-sm font-semibold text-white/80">
            {intelligence.priority}
          </p>
        </div>
        <Sparkles size={16} strokeWidth={1.6} className="text-violet-300/70" />
      </section>

      <section>
        <div className="flex items-center gap-2">
          <AlertCircle size={14} strokeWidth={1.7} className="text-amber-200/70" />
          <p className="text-xs font-medium text-white/65">
            {copy.claimsToVerify}
          </p>
        </div>
        <div className="mt-3">
          {renderList(intelligence.facts, copy.noClaims)}
        </div>
      </section>

      <section>
        <div className="flex items-center gap-2">
          <Lightbulb size={14} strokeWidth={1.7} className="text-violet-200/70" />
          <p className="text-xs font-medium text-white/65">{copy.signals}</p>
        </div>
        <div className="mt-3">
          {renderList(intelligence.signals, copy.noSignals)}
        </div>
      </section>

      <section>
        <p className="text-xs font-medium text-white/65">{copy.missingData}</p>
        <div className="mt-3">
          {renderList(intelligence.missingData, copy.noMissingData)}
        </div>
      </section>

      <section className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5">
        <p className="text-xs font-medium text-white/65">
          {copy.recommendedAction}
        </p>
        <p className="mt-2 text-sm leading-5 text-white/60">
          {intelligence.recommendedAction}
        </p>
        <p className="mt-4 text-xs font-medium text-white/65">{copy.nextStep}</p>
        <p className="mt-2 text-sm leading-5 text-white/60">
          {intelligence.nextStep}
        </p>
      </section>

      <p className="border-t border-white/[0.07] pt-3 text-center text-[11px] leading-5 text-white/35">
        {copy.disclaimer}
      </p>
    </div>
  );
}
