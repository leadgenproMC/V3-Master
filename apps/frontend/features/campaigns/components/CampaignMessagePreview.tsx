"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Copy, Sparkles } from "lucide-react";

import type { GeneratedContent } from "@/core/ai-engine/contracts/content-generation.contract";
import type { FlowNode } from "@/features/campaigns/types/campaign-flow.types";
import type { CampaignReviewCustomization } from "@/features/campaigns/ports/campaign-review-customization.port";
import CampaignTestExecutionPanel from "./CampaignTestExecutionPanel";
import type { CampaignStatus } from "../types/campaign.types";

interface CampaignMessagePreviewProps {
  node: FlowNode | null;
  campaignId: string;
  locale: string;
  workspaceId: string;
  campaignStatus: CampaignStatus;
  hasFlow: boolean;
  aiProposal: GeneratedContent | null;
  aiError: string | null;
  isGeneratingAI: boolean;
  onGenerateAI: () => void;
  className?: string;
  style?: CSSProperties;
}

interface LoadedCustomization {
  nodeId: string;
  value: CampaignReviewCustomization;
}

function getNodeMessage(node: FlowNode | null) {
  if (!node) {
    return "";
  }

  switch (node.type) {
    case "email":
      return node.config.body || "";
    case "whatsapp":
      return node.config.message || "";
    case "social":
      return node.config.content || "";
    default:
      return "";
  }
}

export default function CampaignMessagePreview({
  node,
  campaignId,
  locale,
  workspaceId,
  campaignStatus,
  hasFlow,
  aiProposal,
  aiError,
  isGeneratingAI,
  onGenerateAI,
  className = "",
  style,
}: CampaignMessagePreviewProps) {
  const [loadedCustomization, setLoadedCustomization] =
    useState<LoadedCustomization | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedProposal, setCopiedProposal] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadCustomization() {
      if (!node) {
        return;
      }

      try {
        const response = await fetch(
          `/api/campaigns/${encodeURIComponent(campaignId)}/review-context?nodeId=${encodeURIComponent(node.id)}`,
          { cache: "no-store" }
        );
        const result = await response.json();

        if (!response.ok || !result.ok) {
          throw new Error(result.error || "ERROR_LOADING_CAMPAIGN_REVIEW_CONTEXT");
        }

        if (!cancelled) {
          setLoadedCustomization({
            nodeId: node.id,
            value: result.customization as CampaignReviewCustomization,
          });
          setLoadError(null);
        }
      } catch {
        if (!cancelled) {
          setLoadError("No se pudieron cargar los elementos de marca.");
        }
      }
    }

    void loadCustomization();

    return () => {
      cancelled = true;
    };
  }, [campaignId, node]);

  const isEmail = node?.type === "email";
  const isMessageNode =
    node?.type === "email" ||
    node?.type === "whatsapp" ||
    node?.type === "social";
  const subject = isEmail ? node.config.subject || "" : "";
  const customization =
    node && loadedCustomization?.nodeId === node.id
      ? loadedCustomization.value
      : null;
  const imageUrl = customization?.imageUrl;
  const logoUrl = customization?.logoUrl;
  const termsUrl = customization?.termsUrl ?? "";
  const privacyUrl = customization?.privacyUrl ?? "";
  const termsText = customization?.termsText ?? "";
  const unsubscribeEnabled = customization?.unsubscribeEnabled ?? false;

  const correctHref = node
    ? `/${locale}/workspace/${workspaceId}/workspace-editor?campaignId=${encodeURIComponent(campaignId)}&nodeId=${encodeURIComponent(node.id)}`
    : `/${locale}/workspace/${workspaceId}/workspace-editor?campaignId=${encodeURIComponent(campaignId)}`;

  return (
    <section
      className={`flex min-w-0 flex-col rounded-xl border border-white/10 bg-zinc-950/80 p-4 sm:p-5 ${className}`}
      style={style}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-white">Vista previa del mensaje</h3>
          <p className="mt-1 text-xs text-white/45">
            {node ? `${node.label} · ${node.type}` : "Selecciona un nodo del flujo"}
          </p>
        </div>
        {node ? (
          <div className="flex shrink-0 items-center gap-2">
            {isMessageNode ? (
              <button
                type="button"
                onClick={onGenerateAI}
                disabled={isGeneratingAI}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#6000CF]/30 bg-[#6000CF]/15 px-3 text-xs font-medium text-white/85 transition hover:bg-[#6000CF]/25 disabled:cursor-wait disabled:opacity-50"
              >
                <Sparkles size={14} />
                {isGeneratingAI ? "Generando..." : "IA"}
              </button>
            ) : null}
            <Link
              href={correctHref}
              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-white/10 px-3 text-xs font-medium text-white/75 transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/50"
            >
              {isMessageNode ? "Corregir mensaje" : "Editar nodo"}
            </Link>
          </div>
        ) : null}
      </div>

      {aiError ? (
        <p role="alert" className="mt-3 text-xs text-red-300">{aiError}</p>
      ) : null}

      {loadError ? (
        <p role="alert" className="mt-3 text-xs text-amber-300">
          {loadError}
        </p>
      ) : null}

      <div className="mx-auto mt-4 w-full max-w-xl overflow-hidden rounded-lg border border-black/10 bg-white text-zinc-900 shadow-lg">
        {isEmail ? (
          <>
            {logoUrl ? (
              <div className="flex min-h-20 items-center justify-center border-b border-zinc-100 px-5 py-4">
                <Image
                  src={logoUrl}
                  alt={customization?.brandName || "Logo de marca"}
                  width={320}
                  height={128}
                  unoptimized
                  className="max-h-14 max-w-48 object-contain"
                />
              </div>
            ) : customization?.brandName ? (
              <div className="border-b border-zinc-100 px-5 py-4 text-center text-sm font-semibold">
                {customization.brandName}
              </div>
            ) : null}

            <div className="space-y-4 p-5 sm:p-7">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Asunto
                </p>
                <p className="mt-1 wrap-break-word text-sm font-semibold">
                  {subject || "Añade un asunto en el Editor de nodo"}
                </p>
              </div>

              {imageUrl ? (
                <Image
                  src={imageUrl}
                  alt={customization?.imageAlt || "Imagen del mensaje"}
                  width={800}
                  height={450}
                  unoptimized
                  className="max-h-64 w-full rounded-md object-contain"
                />
              ) : null}

              <div className="min-h-20 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-zinc-700">
                {getNodeMessage(node) || "El contenido del mensaje aparecerá aquí."}
              </div>

              {customization?.signature ? (
                <p className="whitespace-pre-wrap border-t border-zinc-100 pt-4 text-sm leading-5 text-zinc-600">
                  {customization.signature}
                </p>
              ) : null}
            </div>

            {customization?.footerText || termsText || termsUrl || privacyUrl || unsubscribeEnabled ? (
              <footer className="space-y-2 border-t border-zinc-100 bg-zinc-50 px-5 py-4 text-center text-[11px] leading-5 text-zinc-500">
                {customization?.footerText ? <p>{customization.footerText}</p> : null}
                {termsText ? (
                  <p className="whitespace-pre-wrap wrap-break-word text-sm leading-6 text-zinc-700 mb-2">
                    {termsText}
                  </p>
                ) : null}
                <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
                  {termsUrl ? (
                    <a href={termsUrl} className="underline">Condiciones de uso</a>
                  ) : null}
                  {privacyUrl ? (
                    <a href={privacyUrl} className="underline">Privacidad</a>
                  ) : null}
                  {unsubscribeEnabled ? (
                    <span className="underline">Darse de baja</span>
                  ) : null}
                </div>
              </footer>
            ) : null}
          </>
        )         : node && (node.type === "whatsapp" || node.type === "social") ? (
          <div className="min-h-36 whitespace-pre-wrap wrap-break-word p-5 text-sm leading-6">
            {getNodeMessage(node)}
            {termsText ? (
              <div className="mt-3 pt-3 border-t border-zinc-100 text-xs text-zinc-500">
                {termsText}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex min-h-36 items-center justify-center p-5 text-center text-sm text-zinc-500">
            Este nodo no envía un mensaje.
          </div>
        )}
      </div>

      {aiProposal ? (
        <section className="mt-4 rounded-lg border border-[#6000CF]/25 bg-[#6000CF]/[0.06] p-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="flex items-center gap-2 text-xs font-semibold text-white/85">
              <Sparkles size={14} className="text-[#a78bfa]" />
              Propuesta de IA · sin aplicar
            </h4>
            <button
              type="button"
              onClick={async () => {
                const content = isEmail
                  ? `Asunto: ${aiProposal.subject}\n\n${aiProposal.body}`
                  : aiProposal.content || aiProposal.body;
                await navigator.clipboard.writeText(content);
                setCopiedProposal(true);
              }}
              className="inline-flex min-h-9 items-center gap-2 rounded-md border border-white/10 px-2.5 text-xs text-white/70 hover:bg-white/10"
            >
              {copiedProposal ? <Check size={13} /> : <Copy size={13} />}
              {copiedProposal ? "Copiada" : "Copiar"}
            </button>
          </div>
          {isEmail && aiProposal.subject ? (
            <p className="mt-3 break-words text-xs text-white/75">
              <span className="text-white/45">Asunto: </span>
              {aiProposal.subject}
            </p>
          ) : null}
          <p className="mt-2 whitespace-pre-wrap wrap-break-word text-xs leading-5 text-white/75">
            {isEmail ? aiProposal.body : aiProposal.content || aiProposal.body}
          </p>
          {aiProposal.rationale ? (
            <p className="mt-3 border-t border-white/10 pt-2 text-[11px] leading-4 text-white/45">
              {aiProposal.rationale}
            </p>
          ) : null}
          <p className="mt-3 text-[11px] text-white/40">
            Para aplicar cambios, abre el Editor de nodo con “Corregir mensaje”.
          </p>
        </section>
      ) : null}

      <div className="mt-auto border-t border-white/10 pt-4">
        <CampaignTestExecutionPanel
          campaignId={campaignId}
          hasFlow={hasFlow}
          status={campaignStatus}
          centered
        />
      </div>
    </section>
  );
}
