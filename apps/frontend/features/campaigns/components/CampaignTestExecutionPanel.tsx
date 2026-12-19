"use client";

import { useState } from "react";
import { Play, X } from "lucide-react";
import type { CampaignStatus } from "../types/campaign.types";

interface CampaignTestExecutionPanelProps {
  campaignId: string;
  hasFlow: boolean;
  status: CampaignStatus;
  compact?: boolean;
  centered?: boolean;
}

interface TestRecipient {
  id: string;
  email: string;
  companyName: string;
  qualification: string;
}

interface CampaignTestResult {
  recipientCount: number;
  simulatedMessageCount: number;
  steps: Array<{
    nodeId: string;
    label: string;
    simulatedMessages: number;
  }>;
}

export default function CampaignTestExecutionPanel({
  campaignId,
  hasFlow,
  status,
  compact = false,
  centered = false,
}: CampaignTestExecutionPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [recipients, setRecipients] = useState<TestRecipient[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CampaignTestResult | null>(null);

  async function openAudienceConfirmation() {
    setIsOpen(true);
    setSelectedIds([]);
    setResult(null);
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch(
        `/api/campaigns/${encodeURIComponent(campaignId)}/execute`,
        { cache: "no-store" }
      );
      const payload = await response.json();

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "CAMPAIGN_AUDIENCE_LOAD_FAILED");
      }

      setRecipients(payload.recipients as TestRecipient[]);
    } catch {
      setError("No se pudo cargar la audiencia de prueba.");
    } finally {
      setIsLoading(false);
    }
  }

  function toggleRecipient(recipientId: string) {
    setSelectedIds((current) => {
      if (current.includes(recipientId)) {
        return current.filter((id) => id !== recipientId);
      }

      return current.length < 10 ? [...current, recipientId] : current;
    });
  }

  async function executeTestRun() {
    if (selectedIds.length === 0 || isExecuting) {
      return;
    }

    setIsExecuting(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/campaigns/${encodeURIComponent(campaignId)}/execute`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leadIds: selectedIds }),
        }
      );
      const payload = await response.json();

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "CAMPAIGN_TEST_EXECUTION_FAILED");
      }

      setResult(payload as CampaignTestResult);
    } catch {
      setError(
        "No se pudo completar la prueba. Revisa el flujo y el contenido de sus nodos email."
      );
    } finally {
      setIsExecuting(false);
    }
  }

  return (
    <>
      <div className={`mt-4 ${centered ? "flex flex-col items-center" : ""}`}>
        <button
          type="button"
          onClick={() => void openAudienceConfirmation()}
          disabled={!hasFlow || isLoading}
          title={compact ? "Ejecutar campaña (modo prueba)" : undefined}
          aria-label={`Ejecutar campaña ${campaignId} en modo prueba`}
          aria-describedby={compact ? undefined : "campaign-execution-requirement"}
          className={`inline-flex items-center rounded-lg border font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
            compact
              ? "h-9 w-9 justify-center p-0"
              : `min-h-10 gap-2 px-3 text-xs ${centered ? "justify-center" : ""}`
          } ${
            status === "active"
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25"
              : "border-white/15 bg-white/[0.04] text-white/80 hover:bg-white/10"
          }`}
        >
          <Play size={16} />
          {!compact ? "Ejecutar campaña" : null}
        </button>
        {!compact ? (
          <p id="campaign-execution-requirement" className={`mt-2 text-xs text-white/40 ${centered ? "text-center" : ""}`}>
            Modo de prueba: usa MockEmailProvider; no entrega correos reales ni cambia el estado de campaña.
          </p>
        ) : null}
      </div>

      {isOpen ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="campaign-test-title"
            className="flex max-h-[90dvh] w-full max-w-xl flex-col rounded-t-2xl border border-white/10 bg-[#09090b] p-5 shadow-2xl sm:rounded-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="campaign-test-title" className="text-base font-semibold text-white">
                  Confirmar audiencia · modo de prueba
                </h2>
                <p className="mt-1 text-xs leading-5 text-white/45">
                  Selecciona entre 1 y 10 contactos. No se enviará ningún correo real.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar confirmación de audiencia"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/50"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border border-white/10">
              {isLoading ? (
                <p className="p-4 text-sm text-white/50">Cargando contactos...</p>
              ) : recipients.length === 0 ? (
                <p className="p-4 text-sm text-white/50">
                  No hay leads con email disponible en este workspace.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {recipients.map((recipient) => {
                    const checked = selectedIds.includes(recipient.id);

                    return (
                      <label
                        key={recipient.id}
                        className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2.5 transition hover:bg-white/[0.03]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!checked && selectedIds.length >= 10}
                          onChange={() => toggleRecipient(recipient.id)}
                          className="h-4 w-4 shrink-0 accent-[#6000CF]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-white/85">
                            {recipient.companyName}
                          </span>
                          <span className="block truncate text-xs text-white/45">
                            {recipient.email}
                          </span>
                        </span>
                        <span className="shrink-0 text-[10px] capitalize text-white/35">
                          {recipient.qualification}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <p className="mt-3 text-xs text-white/40">
              {selectedIds.length}/10 seleccionados · Los nodos de espera no esperan durante una prueba.
            </p>

            {error ? (
              <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>
            ) : null}

            {result ? (
              <div className="mt-3 rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-xs text-emerald-100">
                <p className="font-medium">Prueba completada sin envíos reales.</p>
                <p className="mt-1">
                  {result.simulatedMessageCount} mensajes simulados para {result.recipientCount} contactos.
                </p>
                <ul className="mt-2 space-y-1 text-emerald-100/70">
                  {result.steps.map((step) => (
                    <li key={step.nodeId}>
                      {step.label}: {step.simulatedMessages} mensajes
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-4 flex justify-end gap-2 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-h-10 rounded-lg border border-white/10 px-3 text-xs text-white/65 transition hover:bg-white/5"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => void executeTestRun()}
                disabled={isLoading || isExecuting || selectedIds.length === 0}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#6000CF] px-4 text-xs font-medium text-white transition hover:bg-[#721aff] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play size={14} />
                {isExecuting ? "Probando..." : "Ejecutar prueba"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
