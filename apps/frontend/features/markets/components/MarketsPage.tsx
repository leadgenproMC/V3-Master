"use client";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  CircleX,
  Compass,
  Globe2,
  LoaderCircle,
  Search,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  marketAnalysisResultSchema,
  marketResearchDetailResponseSchema,
  marketResearchesResponseSchema,
  marketResearchResponseSchema,
  type MarketResearchView,
  type MarketResearchSource,
  type MarketResearchStatus,
  type VerificationStatus,
} from "../contracts/market-research.schema";
interface MarketsPageProps {
  locale: string;
  workspaceId: string;
  userId: string;
}
interface MarketResearchDraft {
  query: string;
  sector: string;
  geography: string;
  objective: string;
}
const initialDraft: MarketResearchDraft = {
  query: "",
  sector: "",
  geography: "",
  objective: "competitive-landscape",
};
const researchObjectives = [
  {
    value: "competitive-landscape",
    label: "Panorama competitivo",
    description: "Identificar competidores y comparar su posicionamiento.",
  },
  {
    value: "market-opportunities",
    label: "Oportunidades de mercado",
    description: "Investigar necesidades y posibles espacios de mercado.",
  },
  {
    value: "market-trends",
    label: "Tendencias del mercado",
    description: "Investigar cambios, señales y tendencias relevantes.",
  },
];

const statusLabels: Record<MarketResearchStatus, string> = {
  queued: "En cola",
  running: "En curso",
  partial: "Parcial · requiere fuentes verificables",
  completed: "Completada",
  failed: "Fallida",
  cancelled: "Cancelada",
};

function isActiveStatus(status: MarketResearchStatus): boolean {
  return status === "queued" || status === "running";
}

function objectiveLabel(value: string): string {
  return researchObjectives.find((objective) => objective.value === value)?.label ?? value;
}

const verificationLabels: Record<VerificationStatus, string> = {
  verificada: "Verificada",
  corroborada: "Corroborada",
  parcialmente_respaldada: "Parcialmente respaldada",
  no_verificada: "No verificada",
  contradictoria: "Contradictoria",
};

const verificationColors: Record<VerificationStatus, string> = {
  verificada: "text-emerald-300 border-emerald-300/20 bg-emerald-300/5",
  corroborada: "text-violet-300 border-violet-300/20 bg-violet-300/5",
  parcialmente_respaldada: "text-amber-300 border-amber-300/20 bg-amber-300/5",
  no_verificada: "text-zinc-500 border-zinc-800/50 bg-zinc-900/50",
  contradictoria: "text-rose-300 border-rose-300/20 bg-rose-300/5",
};

export default function MarketsPage({
  locale,
  workspaceId,
  userId,
}: MarketsPageProps) {
  const [draft, setDraft] = useState<MarketResearchDraft>(initialDraft);
  const [submittedDraft, setSubmittedDraft] =
    useState<MarketResearchDraft | null>(null);
  const [researches, setResearches] = useState<MarketResearchView[]>([]);
  const [nextHistoryOffset, setNextHistoryOffset] = useState<number | null>(null);
  const [activeResearch, setActiveResearch] = useState<MarketResearchView | null>(null);
  const [activeSources, setActiveSources] = useState<MarketResearchSource[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [actionError, setActionError] = useState("");
  const idempotencyKeyRef = useRef<string | null>(null);
  const hasActiveResearch = researches.some((research) => isActiveStatus(research.status));

  useEffect(() => {
    let isMounted = true;
    let timer: number | undefined;

    async function refresh() {
      try {
        const query = new URLSearchParams({ workspaceId });
        const response = await fetch(`/api/markets/researches?${query.toString()}`, {
          cache: "no-store",
        });
        const payload: unknown = await response.json();
        const parsed = marketResearchesResponseSchema.safeParse(payload);
        if (!response.ok || !parsed.success) {
          throw new Error("No se pudo cargar el historial de Mercados.");
        }
        if (!isMounted) {
          return;
        }
        setResearches((current) => {
          const firstPageIds = new Set(parsed.data.researches.map((research) => research.id));
          const previouslyLoadedOlder = current.slice(50).filter(
            (research) => !firstPageIds.has(research.id),
          );
          return [...parsed.data.researches, ...previouslyLoadedOlder];
        });
        setNextHistoryOffset((currentOffset) => currentOffset ?? parsed.data.nextOffset);
        setIsLoadingHistory(false);
        if (activeResearch) {
          const detailQuery = new URLSearchParams({
            workspaceId,
            id: activeResearch.id,
          });
          const detailResponse = await fetch(
            `/api/markets/researches?${detailQuery.toString()}`,
            { cache: "no-store" },
          );
          const detailPayload: unknown = await detailResponse.json();
          const detail = marketResearchDetailResponseSchema.safeParse(detailPayload);
          if (detailResponse.ok && detail.success && isMounted) {
            setActiveResearch(detail.data.research);
            setActiveSources(detail.data.sources);
            setResearches((current) => current.map((research) =>
              research.id === detail.data.research.id ? detail.data.research : research,
            ));
          }
        }
      } catch {
        if (isMounted) {
          setActionError("No se pudo cargar el historial de investigaciones.");
          setIsLoadingHistory(false);
        }
      }
    }

    void refresh();
    if (hasActiveResearch) {
      timer = window.setInterval(() => void refresh(), 4000);
    }

    return () => {
      isMounted = false;
      if (timer !== undefined) {
        window.clearInterval(timer);
      }
    };
  }, [activeResearch?.id, hasActiveResearch, workspaceId]);
  function updateDraft(
    field: keyof MarketResearchDraft,
    value: string,
  ) {
    setDraft((current) => ({
      ...current,
      [field]: value,
    }));
    idempotencyKeyRef.current = null;
    setSubmittedDraft(null);
    setActiveResearch(null);
    setActiveSources([]);
  }
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.query.trim() || !draft.sector.trim() || !draft.geography.trim()) {
      return;
    }
    setSubmittedDraft({
      ...draft,
      query: draft.query.trim(),
      sector: draft.sector.trim(),
      geography: draft.geography.trim(),
    });
    setActionError("");
  }

  async function startResearch() {
    if (!submittedDraft || isStarting) {
      return;
    }
    setIsStarting(true);
    setActionError("");
    try {
      const idempotencyKey = idempotencyKeyRef.current ?? crypto.randomUUID();
      idempotencyKeyRef.current = idempotencyKey;
      const query = new URLSearchParams({ workspaceId });
      const response = await fetch(`/api/markets/researches?${query.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...submittedDraft, idempotencyKey }),
      });
      const payload: unknown = await response.json();
      const parsed = marketResearchResponseSchema.safeParse(payload);
      if (response.status === 409) {
        throw new Error("La clave de solicitud ya se usó con otros datos. Prepara de nuevo la investigación.");
      }
      if (!response.ok || !parsed.success) {
        throw new Error("No se pudo iniciar la investigación.");
      }
      setActiveResearch(parsed.data.research);
      setActiveSources(parsed.data.sources ?? []);
      setResearches((current) => [
        parsed.data.research,
        ...current.filter((item) => item.id !== parsed.data.research.id),
      ]);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo iniciar la investigación.");
    } finally {
      setIsStarting(false);
    }
  }

  async function openResearch(researchId: string) {
    setActionError("");
    try {
      const query = new URLSearchParams({ workspaceId, id: researchId });
      const response = await fetch(`/api/markets/researches?${query.toString()}`, {
        cache: "no-store",
      });
      const payload: unknown = await response.json();
      const parsed = marketResearchDetailResponseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        throw new Error("No se pudo abrir la investigación.");
      }
      setActiveResearch(parsed.data.research);
      setActiveSources(parsed.data.sources);
      setSubmittedDraft({
        query: parsed.data.research.query,
        sector: parsed.data.research.sector,
        geography: parsed.data.research.geography,
        objective: parsed.data.research.objective,
      });
      setDraft({
        query: parsed.data.research.query,
        sector: parsed.data.research.sector,
        geography: parsed.data.research.geography,
        objective: parsed.data.research.objective,
      });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo abrir la investigación.");
    }
  }

  async function loadOlderResearches() {
    if (nextHistoryOffset === null || isLoadingHistory) {
      return;
    }
    setIsLoadingHistory(true);
    try {
      const query = new URLSearchParams({
        workspaceId,
        offset: String(nextHistoryOffset),
      });
      const response = await fetch(`/api/markets/researches?${query.toString()}`, {
        cache: "no-store",
      });
      const payload: unknown = await response.json();
      const parsed = marketResearchesResponseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        throw new Error("No se pudo cargar el resto del historial.");
      }
      setResearches((current) => {
        const knownIds = new Set(current.map((research) => research.id));
        return [
          ...current,
          ...parsed.data.researches.filter((research) => !knownIds.has(research.id)),
        ];
      });
      setNextHistoryOffset(parsed.data.nextOffset);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo cargar el resto del historial.");
    } finally {
      setIsLoadingHistory(false);
    }
  }

  async function cancelResearch(researchId: string) {
    try {
      const query = new URLSearchParams({ workspaceId });
      const response = await fetch(
        `/api/markets/researches/${encodeURIComponent(researchId)}/cancel?${query.toString()}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error("No se pudo cancelar la investigación.");
      }
      setResearches((current) => current.map((research) =>
        research.id === researchId
          ? { ...research, status: "cancelled", cancelled_at: new Date().toISOString() }
          : research,
      ));
      setActiveResearch((current) => current?.id === researchId
        ? { ...current, status: "cancelled", cancelled_at: new Date().toISOString() }
        : current,
      );
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo cancelar la investigación.");
    }
  }

  async function retryCompletion(researchId: string) {
    try {
      const query = new URLSearchParams({ workspaceId });
      const response = await fetch(
        `/api/markets/researches/${encodeURIComponent(researchId)}/retry?${query.toString()}`,
        { method: "POST" },
      );
      const payload: unknown = await response.json();
      const parsed = marketResearchResponseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        throw new Error("No se pudo reintentar la finalización.");
      }
      setActiveResearch(parsed.data.research);
      setResearches((current) => current.map((research) =>
        research.id === researchId ? parsed.data.research : research,
      ));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo reintentar la finalización.");
    }
  }

  const activeAnalysis = activeResearch?.result
    ? marketAnalysisResultSchema.safeParse(activeResearch.result)
    : null;
  const analysis = activeAnalysis?.success ? activeAnalysis.data : null;
  const analysisSections: { title: string; items: string[] }[] = analysis
    ? [
        { title: "Arquetipos competitivos", items: analysis.competitor_archetypes },
        { title: "Oportunidades a validar", items: analysis.opportunities },
        { title: "Riesgos a validar", items: analysis.risks },
        { title: "Tendencias a validar", items: analysis.trends_to_validate },
        { title: "Supuestos", items: analysis.assumptions },
        { title: "Preguntas abiertas", items: analysis.questions_to_validate },
      ]
    : [];

  return (
    <main className="min-h-full text-white">
      <div className="mx-auto w-full max-w-7xl space-y-7 pb-10">
        <Link
          href={`/${locale}/workspace/${workspaceId}/dashboard`}
          className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
        >
          <ArrowLeft size={15} />
          Volver al dashboard
        </Link>
        <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#6000fc]/30 bg-[#6000fc]/10">
              <Compass size={22} className="text-[#8b5cf6]" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
                Inteligencia de mercado
              </p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                Mercados
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
                Investiga tu mercado, comprende a tus competidores y descubre
                oportunidades respaldadas por fuentes verificables.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-white/10 px-3 py-2 text-xs text-white/50 sm:self-auto">
            <ShieldCheck size={14} />
            Evidencia requerida para completar
          </div>
        </header>
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
          <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
            <div className="border-b border-white/10 px-5 py-5 sm:px-6">
              <div className="flex items-center gap-3">
                <Search size={18} className="text-[#8b5cf6]" />
                <div>
                  <h2 className="text-base font-semibold">
                    Nueva investigación
                  </h2>
                  <p className="mt-1 text-xs text-white/45">
                    Define el mercado y la pregunta que necesitas resolver.
                  </p>
                </div>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
              <div className="space-y-2">
                <label
                  htmlFor="market-query"
                  className="block text-sm font-medium text-white/80"
                >
                  ¿Qué quieres investigar?
                </label>
                <textarea
                  id="market-query"
                  name="query"
                  required
                  minLength={8}
                  maxLength={1200}
                  rows={4}
                  value={draft.query}
                  onChange={(event) =>
                    updateDraft("query", event.target.value)
                  }
                  placeholder="Ej.: Analizar el mercado de automatización comercial para pymes y sus principales competidores."
                  className="w-full resize-y rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-white/25 focus:border-[#6000fc]/70"
                />
                <p className="text-xs text-white/35">
                  Describe la pregunta comercial que necesitas responder.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="market-sector"
                    className="block text-sm font-medium text-white/80"
                  >
                    Sector o industria
                  </label>
                  <input
                    id="market-sector"
                    name="sector"
                    required
                    maxLength={160}
                    value={draft.sector}
                    onChange={(event) =>
                      updateDraft("sector", event.target.value)
                    }
                    placeholder="Ej.: SaaS B2B"
                    className="w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#6000fc]/70"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="market-geography"
                    className="block text-sm font-medium text-white/80"
                  >
                    Geografía objetivo
                  </label>
                  <input
                    id="market-geography"
                    name="geography"
                    required
                    maxLength={160}
                    value={draft.geography}
                    onChange={(event) =>
                      updateDraft("geography", event.target.value)
                    }
                    placeholder="Ej.: España"
                    className="w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#6000fc]/70"
                  />
                </div>
              </div>
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-white/80">
                  Objetivo de investigación
                </legend>
                {researchObjectives.map((objective) => (
                  <label
                    key={objective.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                      draft.objective === objective.value
                        ? "border-[#6000fc]/60 bg-[#6000fc]/[0.08]"
                        : "border-white/10 bg-black/10 hover:border-white/20"
                    }`}
                  >
                    <input
                      type="radio"
                      name="objective"
                      value={objective.value}
                      checked={draft.objective === objective.value}
                      onChange={(event) =>
                        updateDraft("objective", event.target.value)
                      }
                      className="mt-1 accent-[#6000fc]"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-white/85">
                        {objective.label}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-white/45">
                        {objective.description}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6000fc] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#7020ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b5cf6]"
              >
                Preparar investigación
                <ArrowUpRight size={16} />
              </button>
              <p className="text-xs leading-5 text-white/35">
                Preparar la solicitud no inicia una investigación ni consume
                créditos. Al iniciarla, la IA puede guardar hipótesis parciales;
                solo una investigación completada con fuentes verificables consume un crédito.
              </p>
            </form>
          </section>
          <div className="space-y-6">
            <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <Target size={18} className="text-[#8b5cf6]" />
                <h2 className="text-base font-semibold">
                  Alcance de la investigación
                </h2>
              </div>
              {submittedDraft ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-xl border border-[#6000fc]/30 bg-[#6000fc]/[0.06] p-4">
                  <p className="text-xs text-white/45">
                      Solicitud preparada{activeResearch ? " · Investigación iniciada" : " · Pendiente de ejecución"}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/85">
                      {submittedDraft.query}
                    </p>
                  </div>
                  <dl className="space-y-3">
                    <div>
                      <dt className="text-xs text-white/40">Sector</dt>
                      <dd className="mt-1 text-sm text-white/80">
                        {submittedDraft.sector}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-white/40">Geografía</dt>
                      <dd className="mt-1 text-sm text-white/80">
                        {submittedDraft.geography}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-white/40">Objetivo</dt>
                      <dd className="mt-1 text-sm text-white/80">
                        {researchObjectives.find(
                          (objective) =>
                            objective.value === submittedDraft.objective,
                        )?.label}
                      </dd>
                    </div>
                  </dl>
                  {activeResearch ? (
                    <div className="space-y-3 rounded-xl border border-white/10 bg-black/15 p-4">
                      <p role="status" className="flex items-center gap-2 text-xs text-white/65">
                        {isActiveStatus(activeResearch.status)
                          ? <LoaderCircle size={14} className="animate-spin text-violet-300" />
                          : activeResearch.status === "completed"
                            ? <CheckCircle2 size={14} className="text-emerald-300" />
                            : activeResearch.status === "failed" || activeResearch.status === "cancelled"
                              ? <CircleX size={14} className="text-rose-300" />
                              : <ShieldCheck size={14} className="text-amber-300" />}
                        {statusLabels[activeResearch.status]}
                      </p>
                      <p className="text-xs leading-5 text-white/40">
                        Solicitud {activeResearch.id} · {new Date(activeResearch.created_at).toLocaleString(locale)}
                      </p>
                      {(isActiveStatus(activeResearch.status) || activeResearch.status === "partial")
                        && activeResearch.user_id === userId && (
                        <button
                          type="button"
                          className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/60 transition hover:bg-white/5 hover:text-white"
                          onClick={() => void cancelResearch(activeResearch.id)}
                        >
                          Cancelar investigación
                        </button>
                      )}
                      {activeResearch.status === "partial" && (
                        <p className="text-xs leading-5 text-amber-200/80">
                          La IA generó hipótesis exploratorias. Sin un proveedor de fuentes verificables, el resultado permanece parcial y no consume créditos.
                        </p>
                      )}
                      {activeResearch.status === "partial"
                        && activeResearch.error_code === "INSUFFICIENT_CREDITS"
                        && activeResearch.user_id === userId && (
                          <button
                            type="button"
                            className="rounded-lg border border-amber-200/20 px-3 py-2 text-xs text-amber-100/80 transition hover:bg-amber-200/5"
                            onClick={() => void retryCompletion(activeResearch.id)}
                          >
                            Reintentar finalización
                          </button>
                        )}
                      {activeResearch.status === "failed" && activeResearch.error_code && (
                        <p className="text-xs text-rose-200/80">Código: {activeResearch.error_code}</p>
                      )}
                    </div>
                  ) : (
                    <>
                      <p role="status" className="text-xs leading-5 text-white/45">
                        Preparar la solicitud no inicia la investigación. Iníciala cuando quieras guardar la solicitud y enviarla al análisis de IA.
                      </p>
                      <button
                        type="button"
                        disabled={isStarting}
                        onClick={() => void startResearch()}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#6000fc]/40 bg-[#6000fc]/10 px-4 py-3 text-sm font-semibold text-violet-100 transition hover:bg-[#6000fc]/20 disabled:cursor-wait disabled:opacity-50"
                      >
                        {isStarting && <LoaderCircle size={16} className="animate-spin" />}
                        {isStarting ? "Iniciando…" : "Iniciar investigación"}
                        {!isStarting && <ArrowUpRight size={16} />}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="mt-5 rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
                  <Globe2
                    size={24}
                    className="mx-auto text-white/25"
                  />
                  <p className="mt-3 text-sm font-medium text-white/70">
                    Define primero el mercado
                  </p>
                  <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-white/40">
                    Aquí se mostrará el alcance de tu investigación antes de
                    ejecutarla.
                  </p>
                </div>
              )}
            </section>
            <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <BookOpen size={18} className="text-[#8b5cf6]" />
                <h2 className="text-base font-semibold">
                  Resultados y evidencia
                </h2>
              </div>
              <div className="mt-5 space-y-4">
                {analysis && activeResearch ? (
                      <div className="space-y-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.04] p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-amber-200/80">
                          {activeResearch.status === "completed"
                            ? "Resultado con fuentes verificables"
                            : activeSources.length > 0
                              ? "Evidencia recuperada · investigación parcial"
                              : "Hipótesis exploratorias de IA · no verificadas"}
                        </p>
                        <div>
                          <p className="text-xs font-medium text-white/45">Resumen</p>
                          <p className="mt-1 text-sm leading-6 text-white/80">{analysis.executive_summary}</p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-white/45">Definición del mercado</p>
                          <p className="mt-1 text-sm leading-6 text-white/75">{analysis.market_definition}</p>
                        </div>
                        {analysis.findings.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-white/45">Hallazgos con citas</p>
                            <ul className="mt-2 space-y-3">
                              {analysis.findings.map((finding, index) => (
                                <li key={`${index}-${finding.claim}`} className="text-sm leading-6 text-white/75">
                                  <span>{finding.claim}</span>
                                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                                    {finding.evidence.map((citation) => {
                                      const source = activeSources.find((item) => item.source_url === citation.source_url);
                                      return source ? (
                                        <span key={`${citation.source_url}-${citation.quote}`} className="mt-1 block">
                                          <a
                                            href={citation.source_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-xs text-violet-200 underline decoration-violet-200/30 underline-offset-2"
                                          >
                                            {source.publisher ?? source.title}
                                          </a>
                                          <span className="mt-1 block text-xs italic leading-5 text-white/50">“{citation.quote}”</span>
                                        </span>
                                      ) : null;
                                    })}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {analysisSections.map((section) => (
                          section.items.length > 0 ? (
                            <div key={section.title}>
                              <p className="text-xs font-medium text-white/45">{section.title}</p>
                              <ul className="mt-1 list-inside list-disc space-y-1 text-sm leading-5 text-white/70">
                                {section.items.map((item) => <li key={item}>{item}</li>)}
                              </ul>
                            </div>
                          ) : null
                        ))}
                        {activeResearch.status !== "completed" && (
                          <p className="border-t border-white/10 pt-3 text-xs leading-5 text-amber-100/65">
                            {activeSources.length > 0
                              ? "Las fuentes recuperadas no alcanzan el mínimo de diversidad o citas para completar y cobrar esta investigación. El resultado se conserva sin consumir créditos."
                              : "Este análisis se generó con el motor de IA disponible y la solicitud del usuario. No incluye datos actuales, competidores verificados ni fuentes externas."}
                          </p>
                        )}
                      </div>
                ) : activeResearch ? (
                  <div className="rounded-xl border border-white/10 bg-black/10 p-4 text-sm text-white/55">
                    {isActiveStatus(activeResearch.status)
                      ? "La solicitud está en la cola de investigación."
                      : "Esta investigación no contiene un resultado disponible."}
                  </div>
                ) : null}
                {activeSources.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-white/45">
                      Fuentes recuperadas
                    </p>
                    {activeSources.map((source) => {
                      const vStatus =
                        source.verification_status as VerificationStatus;
                      return (
                        <a
                          key={source.id}
                          href={source.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-lg border border-white/10 p-3 text-sm text-violet-200 transition hover:bg-white/5"
                        >
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <span className="font-medium">
                              {source.title}
                            </span>
                            <span className={
                              "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium " +
                              verificationColors[vStatus ?? "no_verificada"]
                            }>
                              {verificationLabels[vStatus ?? "no_verificada"]}
                            </span>
                          </div>
                          <span className="mt-1 block break-all text-xs text-white/40">
                            {source.source_url}
                          </span>
                          {source.published_at && (
                            <span className="mt-1 block text-xs text-white/40">
                              Publicada:{" "}
                              {new Date(source.published_at).toLocaleDateString(
                                locale
                              )}
                            </span>
                          )}
                          {source.excerpt && (
                            <span className="mt-2 block text-xs leading-5 text-white/55">
                              {source.excerpt}
                            </span>
                          )}
                        </a>
                      );
                    })}
                  </div>
                )}
                {[
                  {
                    icon: Users,
                    title: "Panorama competitivo",
                    description: "Empresas y posicionamiento respaldados por fuentes.",
                  },
                  {
                    icon: TrendingUp,
                    title: "Señales del mercado",
                    description: "Tendencias y oportunidades con contexto temporal.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "Fuentes verificables",
                    description: "Referencias, fechas y evidencias de cada conclusión.",
                  },
                ].map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <div key={item.title} className="flex items-start gap-3">
                      <div className="mt-0.5 rounded-lg border border-white/10 bg-white/[0.03] p-2">
                        <ItemIcon size={15} className="text-white/55" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white/75">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-white/40">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
              {!activeResearch && (
                <div className="mt-5 rounded-lg border border-white/10 px-3 py-3">
                  <p className="text-xs leading-5 text-white/40">
                    Aún no hay resultados. Este panel solo mostrará conclusiones
                    cuando existan datos y fuentes recuperados por el servicio.
                  </p>
                </div>
              )}
            </section>
            <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <BookOpen size={18} className="text-[#8b5cf6]" />
                <h2 className="text-base font-semibold">
                  Historial de investigaciones
                </h2>
              </div>
              {actionError && <p role="alert" className="mt-3 text-xs leading-5 text-rose-200">{actionError}</p>}
              {isLoadingHistory ? (
                <p className="mt-3 text-sm text-white/45">Cargando investigaciones…</p>
              ) : researches.length === 0 ? (
                <p className="mt-3 text-sm leading-6 text-white/45">
                  Las investigaciones iniciadas aparecerán aquí con su estado, fecha y acceso al resultado.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {researches.map((research) => (
                    <li key={research.id}>
                      <button
                        type="button"
                        onClick={() => void openResearch(research.id)}
                        className={`w-full rounded-xl border p-3 text-left transition hover:bg-white/[0.04] ${activeResearch?.id === research.id ? "border-[#6000fc]/40 bg-[#6000fc]/[0.06]" : "border-white/10"}`}
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="truncate text-sm font-medium text-white/80">{research.query}</span>
                          <span className="shrink-0 text-[10px] text-white/45">{statusLabels[research.status]}</span>
                        </span>
                        <span className="mt-1 block text-xs text-white/35">
                          {research.sector} · {research.geography} · {objectiveLabel(research.objective)}
                        </span>
                        <span className="mt-1 block text-[10px] text-white/30">
                          {new Date(research.created_at).toLocaleString(locale)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {nextHistoryOffset !== null && (
                <button
                  type="button"
                  disabled={isLoadingHistory}
                  onClick={() => void loadOlderResearches()}
                  className="mt-3 rounded-lg border border-white/10 px-3 py-2 text-xs text-white/60 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
                >
                  {isLoadingHistory ? "Cargando…" : "Cargar investigaciones anteriores"}
                </button>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
