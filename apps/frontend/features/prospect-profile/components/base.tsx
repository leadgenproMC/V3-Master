"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import {
  Activity,
  Building2,
  Globe,
  Mail,
  MapPin,
  Phone,
  Search,
  Sparkles,
  Users,
  Zap,
  Clock,
} from "lucide-react";

import type { Lead } from "@/core/domain/lead";
import type { ProspectAnalysisResult } from "@/core/ai-engine/contracts/prospect-analysis.contract";
import { analyzeWithAIEngine } from "@/core/ai-engine/client/ai-engine.client";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";

import type {
  ProspectProfileData,
  ConfidenceLevel,
} from "../dto/prospect-profile.types";

interface ProspectProfileDictionary {
  title: string;
  openingTitle: string;
  openingDesc: string;
  openingText: string;
  companyProfile: string;
  companyProfileDesc: string;
  peopleIntelligence: string;
  peopleIntelligenceDesc: string;
  companyActivity: string;
  companyActivityDesc: string;
  buyingSignals: string;
  buyingSignalsDesc: string;
  techSalesMarketing: string;
  techSalesMarketingDesc: string;
  businessNeeds: string;
  businessNeedsDesc: string;
  closingTitle: string;
  closingDesc: string;
  closingText: string;
  createWorkspace: string;
  createWorkspaceDesc: string;
  viewLeads: string;
  leadNotFound: string;
  leadNotFoundDesc: string;
  aiButton: string;
  closeAi: string;
  companyName: string;
  niche: string;
  location: string;
  website: string;
  email: string;
  phone: string;
  status: string;
  qualification: string;
  created: string;
  decisionMakers: string;
  gatekeepers: string;
  economicBuyers: string;
  champions: string;
  influencers: string;
  technicalEvaluators: string;
  endUsers: string;
  hiring: string;
  expansion: string;
  investments: string;
  productLaunches: string;
  managementChanges: string;
  buyingSignalDescription: string;
  buyingSignalDate: string;
  buyingSignalSource: string;
  buyingSignalConfidence: string;
  technology: string;
  suppliers: string;
  salesChannels: string;
  marketingPresence: string;
  confirmed: string;
  probable: string;
  hypothesis: string;
  growing: string;
  expanding: string;
  stable: string;
  contracting: string;
  difficulties: string;
  insufficientInfo: string;
  executiveAssessment: string;
  decisionMakerTitle: string;
  gatekeeperTitle: string;
  companyActivityTitle: string;
  buyingSignalsTitle: string;
  technologyTitle: string;
  businessNeedsTitle: string;
  financialTitle: string;
  competitionTitle: string;
  commercialHistoryTitle: string;
  timingTitle: string;
  probabilityTitle: string;
  accessibilityTitle: string;
  urgencyTitle: string;
  compatibilityTitle: string;
  sourceLabel: string;
  confidenceLabel: string;
  dateLabel: string;
}

type ColumnDirection = "information-ai" | "ai-information" | "ai-only";

interface ProspectColumnsProps {
  direction: ColumnDirection;
  information?: React.ReactNode;
  informationAction?: React.ReactNode;
  ai: React.ReactNode;
}

export function ProspectColumns({
  direction,
  information,
  informationAction,
  ai,
}: ProspectColumnsProps) {
  if (direction === "ai-only") {
    return (
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
        <div className="p-5 sm:p-6">{ai}</div>
      </section>
    );
  }

  const aiFirst = direction === "information-ai";

  const informationColumn = (
    <div className="flex min-h-full min-w-0 flex-col p-5 sm:p-6">
      <div className="min-w-0 flex-1">{information}</div>

      {informationAction && (
        <div className={`mt-6 flex ${aiFirst ? "justify-end" : "justify-start"}`}>
          {informationAction}
        </div>
      )}
    </div>
  );

  const aiColumn = (
    <div className="flex min-h-full min-w-0 flex-col p-5 sm:p-6">
      {ai}
    </div>
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="grid grid-cols-1 md:grid-cols-2">
        {aiFirst ? (
          <>
            <div className="order-1 border-b border-white/10 md:border-b-0 md:border-r">
              {aiColumn}
            </div>
            <div className="order-2">{informationColumn}</div>
          </>
        ) : (
          <>
            <div className="order-1 border-b border-white/10 md:border-b-0 md:border-r">
              {informationColumn}
            </div>
            <div className="order-2">{aiColumn}</div>
          </>
        )}
      </div>
    </section>
  );
}

export function SectionHeading({
  title,
  description,
  icon,
}: {
  title: string;
  description?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.02] text-white/65">
        {icon}
      </div>
      <div className="min-w-0">
        <h2 className="text-sm font-medium text-white">{title}</h2>
        {description && (
          <p className="mt-0.5 text-xs text-white/35">{description}</p>
        )}
      </div>
    </div>
  );
}

export function AIConversation({
  leadId,
  workspaceId,
  language = "es",
  title = "AI Assistant",
  description = "Research and analyze this prospect",
  text = "Ask the AI anything about this prospect.",
  errorMessage = "Could not analyze the prospect.",
  placeholder = "Write a question about this prospect...",
  analyzingText = "Analyzing...",
  sendText = "Send",
  availableText = "AI assistant available for this prospect",
}: {
  leadId: string;
  workspaceId: string;
  language?: string;
  title?: string;
  description?: string;
  text?: string;
  errorMessage?: string;
  placeholder?: string;
  analyzingText?: string;
  sendText?: string;
  availableText?: string;
}) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProspectAnalysisResult | null>(null);

  async function handleSubmit() {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || loading) return;

    setLoading(true);
    setError(null);

    try {
      const tenantInfo = await getWorkspaceTenantInfo(workspaceId);
      const response = await analyzeWithAIEngine<ProspectAnalysisResult>({
        workspace_id: workspaceId,
        tenant_type: tenantInfo.tenantType,
        owner_type: tenantInfo.ownerType,
        owner_id: tenantInfo.ownerId,
        capability: "prospect_analysis",
        question: trimmedQuestion,
        context: { prospect_id: leadId },
        language: language,
      });
      setResult(response.result);
    } catch (error) {
      console.error("PROSPECT PROFILE ANALYSIS ERROR:", error);
      setError(error instanceof Error ? error.message : errorMessage);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeading title={title} description={description} icon={<Sparkles size={18} strokeWidth={1.7} />} />
      <div className="rounded-xl border border-[#6000FF]/15 bg-[#6000FF]/[0.035] p-4">
        <p className="text-sm leading-6 text-white/55">{text}</p>

        {result && (
          <div className="mt-5 space-y-4">
            {result.summary && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-white/35">Resumen</p>
                <p className="mt-1 text-sm leading-6 text-white/65">{result.summary}</p>
              </div>
            )}
            {result.claims.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-white/35">Conclusiones</p>
                <div className="mt-2 space-y-2">
                  {result.claims.map((claim) => (
                    <div key={claim.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
                      <p className="text-xs uppercase tracking-wide text-white/30">{claim.type}</p>
                      <p className="mt-1 text-sm leading-6 text-white/65">{claim.statement}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {result.findings.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-white/35">Hallazgos</p>
                <div className="mt-2 space-y-2">
                  {result.findings.map((finding) => (
                    <div key={finding.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
                      <p className="text-sm leading-6 text-white/65">{finding.statement}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {result.next_questions.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-white/35">Siguientes preguntas</p>
                <ul className="mt-2 space-y-1.5">
                  {result.next_questions.map((nextQuestion) => (
                    <li key={nextQuestion} className="text-sm leading-6 text-white/50">{nextQuestion}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="mt-4 text-sm text-red-300/80">{errorMessage}</p>
        )}

        <div className="mt-4 flex flex-col gap-3">
          <input
            type="text"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void handleSubmit();
            }}
            disabled={loading}
            placeholder={placeholder}
            className="min-w-0 w-full rounded-lg border border-white/10 bg-black/10 px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/25 focus:border-[#6000FF]/40 disabled:opacity-50"
          />
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={loading || !question.trim()}
              className="rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white/70 transition hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? analyzingText : sendText}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/30">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6000FF]" />
          {availableText}
        </div>
      </div>
    </div>
  );
}

export function InformationHeading({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return <SectionHeading title={title} description={description} icon={icon} />;
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="text-white/35">{label}</dt>
      <dd className="break-words text-white/70 sm:text-right">{value}</dd>
    </div>
  );
}

export function TagBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.02] px-2 py-1 text-xs uppercase tracking-[0.1em] text-white/60">
      {children}
    </span>
  );
}

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const config: Record<ConfidenceLevel, { color: string; bg: string }> = {
    confirmada: { color: "text-emerald-400", bg: "bg-emerald-500/20" },
    probable: { color: "text-yellow-400", bg: "bg-yellow-500/20" },
    hipotesis: { color: "text-slate-400", bg: "bg-slate-500/20" },
  };
  const c = config[level];
  return (
    <span className={`rounded-full border border-white/10 ${c.bg} px-2 py-1 text-xs uppercase tracking-[0.1em] ${c.color}`}>
      {level}
    </span>
  );
}

export function SourceTag({ source, date }: { source: string; date: string }) {
  return (
    <div className="flex items-center gap-2 text-[10px] text-white/25">
      <span className="flex items-center gap-1">
        <MapPin size={10} strokeWidth={1.5} /> {source}
      </span>
      <span className="flex items-center gap-1">
        <Clock size={10} strokeWidth={1.5} />{" "}
        {new Date(date).toLocaleDateString()}
      </span>
    </div>
  );
}

export type { ProspectProfileDictionary, Lead };
