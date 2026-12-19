"use client";

import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { CheckCircle2, TrendingUp, Clock3 } from "lucide-react";

import CampaignFlowViewer from "./CampaignFlowViewer";
import CampaignMessagePreview from "./CampaignMessagePreview";
import type { Campaign } from "../types/campaign.types";
import type { CampaignFlow, FlowNode } from "../types/campaign-flow.types";
import type { GeneratedContent } from "@/core/ai-engine/contracts/content-generation.contract";

interface CampaignDetailClientProps {
  campaign: Campaign;
  locale: string;
  workspaceId: string;
  initialSelectedNodeId?: string | null;
  dictionary: {
    status: Record<string, string>;
    state: string;
    response: string;
    nextStep: string;
    details: string;
    name: string;
    subject: string;
    channel: string;
    created: string;
    sent: string;
    messages: string;
    strategy: string;
    strategyDesc: string;
    selectedNode: string;
    selectNode: string;
    subjectLabel: string;
    daysLabel: string;
    conditionLabel: string;
  };
}

function getInitialNodeId(
  flow: CampaignFlow | null | undefined,
  requestedNodeId?: string | null
) {
  const nodes = flow?.nodes ?? [];
  return (
    nodes.find((node) => node.id === requestedNodeId)?.id ??
    nodes.find((node) => ["email", "whatsapp", "social"].includes(node.type))?.id ??
    nodes.find((node) => node.type !== "start" && node.type !== "end")?.id ??
    nodes[0]?.id ??
    null
  );
}

const statusIcon = {
  active: CheckCircle2,
  draft: Clock3,
  completed: TrendingUp,
  scheduled: Clock3,
  paused: Clock3,
};

export default function CampaignDetailClient({
  campaign,
  locale,
  workspaceId,
  initialSelectedNodeId,
  dictionary,
}: CampaignDetailClientProps) {
  const StatusIcon = statusIcon[campaign.status];
  const flowNodes = Array.isArray(campaign.flow?.nodes)
    ? campaign.flow.nodes
    : [];
  const flowEdges = Array.isArray(campaign.flow?.edges)
    ? campaign.flow.edges
    : [];
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() =>
    getInitialNodeId(campaign.flow, initialSelectedNodeId)
  );
  const [previewWidthPercent, setPreviewWidthPercent] = useState(62);
  const previewResizeRef = useRef<{
    pointerId: number;
    startX: number;
    startWidthPercent: number;
    containerWidth: number;
  } | null>(null);
  const [aiProposal, setAiProposal] = useState<GeneratedContent | null>(null);
  const [aiProposalNodeId, setAiProposalNodeId] = useState<string | null>(null);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const selectedNode: FlowNode | null =
    campaign.flow?.nodes.find((node) => node.id === selectedNodeId) ?? null;

  function handlePreviewResizeStart(event: PointerEvent<HTMLDivElement>) {
    const container = event.currentTarget.parentElement;

    if (!container || event.button !== 0) {
      return;
    }

    event.preventDefault();
    previewResizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidthPercent: previewWidthPercent,
      containerWidth: container.getBoundingClientRect().width,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePreviewResizeMove(event: PointerEvent<HTMLDivElement>) {
    const resize = previewResizeRef.current;

    if (!resize || resize.pointerId !== event.pointerId || resize.containerWidth <= 0) {
      return;
    }

    const deltaPercent =
      ((resize.startX - event.clientX) / resize.containerWidth) * 100;
    setPreviewWidthPercent(
      Math.min(75, Math.max(40, resize.startWidthPercent + deltaPercent))
    );
  }

  function handlePreviewResizeEnd(event: PointerEvent<HTMLDivElement>) {
    if (previewResizeRef.current?.pointerId === event.pointerId) {
      previewResizeRef.current = null;
    }
  }

  function handleSelectNode(nodeId: string) {
    setSelectedNodeId(nodeId);
    setAiProposal(null);
    setAiProposalNodeId(null);
    setAiError(null);
  }

  async function handleGenerateAISuggestion() {
    if (
      !selectedNode ||
      (selectedNode.type !== "email" &&
        selectedNode.type !== "whatsapp" &&
        selectedNode.type !== "social") ||
      isGeneratingAI
    ) {
      return;
    }

    setIsGeneratingAI(true);
    setAiError(null);
    setAiProposal(null);

    try {
      const response = await fetch(
        `/api/campaigns/${encodeURIComponent(campaign.id)}/ai-suggestion`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nodeId: selectedNode.id }),
        }
      );
      const result = await response.json();

      if (!response.ok || !result.ok || !result.proposal) {
        throw new Error(result.error || "CAMPAIGN_AI_SUGGESTION_FAILED");
      }

      setAiProposal(result.proposal as GeneratedContent);
      setAiProposalNodeId(selectedNode.id);
    } catch {
      setAiError("No se pudo generar la sugerencia. Inténtalo de nuevo.");
    } finally {
      setIsGeneratingAI(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5">
          <div className="flex items-center gap-2 text-violet-300">
            <StatusIcon size={18} />
            <h2 className="text-sm font-medium text-white">
              {dictionary.state}
            </h2>
          </div>

          <p className="mt-4 text-2xl font-semibold text-white">
            {dictionary.status[campaign.status]}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5">
          <div className="flex items-center gap-2 text-emerald-300">
            <TrendingUp size={18} />
            <h2 className="text-sm font-medium text-white">
              {dictionary.response}
            </h2>
          </div>

          <p className="mt-4 text-2xl font-semibold text-white">
            {campaign.responseRate ? `${campaign.responseRate}%` : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5">
          <div className="flex items-center gap-2 text-amber-300">
            <Clock3 size={18} />
            <h2 className="text-sm font-medium text-white">
              {dictionary.nextStep}
            </h2>
          </div>

          <p className="mt-4 text-lg font-medium text-white">
            {campaign.status === "active"
              ? "Revisar respuesta"
              : campaign.status === "draft"
                ? "Revisar contenido"
                : "Analizar resultados"}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-zinc-950/80 p-6">
        <h2 className="text-lg font-medium text-white">
          {dictionary.details}
        </h2>

        <div className="mt-5 space-y-4 text-sm text-white/65">
          <div className="flex justify-between">
            <span>{dictionary.name}:</span>
            <span className="text-white">{campaign.name}</span>
          </div>

          {campaign.subject && (
            <div className="flex justify-between">
              <span>{dictionary.subjectLabel}:</span>
              <span className="text-white">{campaign.subject}</span>
            </div>
          )}

          <div className="flex justify-between">
            <span>{dictionary.channel}:</span>
            <span className="capitalize text-white">{campaign.channel}</span>
          </div>

          <div className="flex justify-between">
            <span>{dictionary.created}:</span>
            <span className="text-white">
              {new Date(campaign.createdAt).toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}
            </span>
          </div>

          {campaign.sentCount && (
            <div className="flex justify-between">
              <span>{dictionary.sent}:</span>
              <span className="text-white">
                {campaign.sentCount} {dictionary.messages}
              </span>
            </div>
          )}
        </div>
      </section>

      {campaign.flow ? (
        <section className="rounded-2xl border border-white/10 bg-zinc-950/80 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-medium text-white">
                {dictionary.strategy}
              </h2>

              <p className="mt-1 text-sm text-white/50">
                {dictionary.strategyDesc}
              </p>
            </div>

            <div className="text-right text-xs text-white/50">
              <p>{flowNodes.length} nodos</p>
              <p>{flowEdges.length} conexiones</p>
            </div>
          </div>

          <CampaignFlowViewer
            flow={campaign.flow}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNode}
          />

          <div
            className="mt-5 flex min-w-0 flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-0"
            style={{
              "--review-flow-basis": `calc(${100 - previewWidthPercent}% - 6px)`,
              "--review-preview-basis": `calc(${previewWidthPercent}% - 6px)`,
            } as CSSProperties}
          >
            <section className="min-w-0 rounded-xl border border-white/10 bg-black/20 p-4 lg:flex-[0_0_var(--review-flow-basis)]">
              <h3 className="text-sm font-semibold text-white">
                {dictionary.selectedNode}
              </h3>
              {selectedNode ? (
                <div className="mt-3 space-y-2 text-sm">
                  <p className="text-white/85">{selectedNode.label}</p>
                  <p className="text-xs capitalize text-white/45">{selectedNode.type}</p>
                  {selectedNode.type === "email" && selectedNode.config.subject ? (
                    <p className="wrap-break-word text-xs text-white/60">
                      {dictionary.subjectLabel}: {selectedNode.config.subject}
                    </p>
                  ) : null}
                  {selectedNode.type === "wait" ? (
                    <p className="text-xs text-white/60">
                      {selectedNode.config.days ?? 1} {dictionary.daysLabel}
                    </p>
                  ) : null}
                  {selectedNode.type === "decision" && selectedNode.config.condition ? (
                    <p className="wrap-break-word text-xs text-white/60">
                      {dictionary.conditionLabel}: {selectedNode.config.condition}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 text-sm text-white/45">{dictionary.selectNode}</p>
              )}
            </section>

            <div
              role="separator"
              aria-label="Redimensionar vista previa del mensaje"
              aria-orientation="vertical"
              aria-valuemin={40}
              aria-valuemax={75}
              aria-valuenow={Math.round(previewWidthPercent)}
              tabIndex={0}
              onPointerDown={handlePreviewResizeStart}
              onPointerMove={handlePreviewResizeMove}
              onPointerUp={handlePreviewResizeEnd}
              onPointerCancel={handlePreviewResizeEnd}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft") {
                  setPreviewWidthPercent((width) => Math.min(75, width + 5));
                } else if (event.key === "ArrowRight") {
                  setPreviewWidthPercent((width) => Math.max(40, width - 5));
                }
              }}
              title="Arrastra para cambiar el ancho de la vista previa"
              className="group hidden w-3 shrink-0 cursor-col-resize touch-none items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 lg:flex"
            >
              <span className="h-12 w-1 rounded-full bg-white/15 transition group-hover:bg-white/40" />
            </div>

            <CampaignMessagePreview
              node={selectedNode}
              campaignId={campaign.id}
              locale={locale}
              workspaceId={workspaceId}
              campaignStatus={campaign.status}
              hasFlow={Boolean(campaign.flow)}
              aiProposal={
                aiProposalNodeId === selectedNodeId ? aiProposal : null
              }
              aiError={aiError}
              isGeneratingAI={isGeneratingAI}
              onGenerateAI={() => void handleGenerateAISuggestion()}
              className="lg:flex-[0_0_var(--review-preview-basis)]"
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}




