"use client";

import {
  ArrowRight,
  Clock3,
  GitBranch,
  Mail,
  MessageCircle,
  Play,
  Share2,
  Square,
  Zap,
} from "lucide-react";

import type {
  CampaignFlow,
  FlowNode,
} from "@/features/campaigns/types/campaign-flow.types";


interface CampaignFlowViewerProps {
  flow: CampaignFlow | null;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

function getNodeAccent(type: FlowNode["type"]) {
  switch (type) {
    case "start":
    case "end":
    case "whatsapp":
      return "#0CB740";

    case "email":
    case "social":
    case "wait":
    case "decision":
    case "action":
    default:
      return "#6000CF";
  }
}

function getNodeIcon(type: FlowNode["type"]) {
  switch (type) {
    case "start":
      return Play;

    case "email":
      return Mail;

    case "whatsapp":
      return MessageCircle;

    case "social":
      return Share2;

    case "wait":
      return Clock3;

    case "decision":
      return GitBranch;

    case "action":
      return Zap;

    case "end":
      return Square;

    default:
      return Zap;
  }
}

export default function CampaignFlowViewer({
  flow,
  selectedNodeId,
  onSelectNode,
}: CampaignFlowViewerProps) {
  const nodes = flow?.nodes ?? [];

  if (!flow || nodes.length === 0) {
    return (
      <div className="mt-5 flex min-h-65 items-center justify-center rounded-xl border border-white/10 bg-black/20 text-sm text-white/45">
        Este flujo todavía no contiene pasos.
      </div>
    );
  }

  return (
    <div className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-black/20">
      <div className="flex min-w-max items-center gap-3 p-4">
        {nodes.map((node, index) => {
          const Icon = getNodeIcon(node.type);
          const accent = getNodeAccent(node.type);
          const previousNode = nodes[index - 1];
          const connectsPrevious = previousNode
            ? flow.edges.some(
                (edge) =>
                  edge.from === previousNode.id && edge.to === node.id
              )
            : false;
          const summary =
            node.type === "email"
              ? node.config.subject || node.config.body
              : node.type === "whatsapp"
                ? node.config.message
                : node.type === "social"
                  ? node.config.content
                  : node.type === "wait"
                    ? `${node.config.days ?? 1} días`
                    : node.type === "decision"
                      ? node.config.condition
                      : undefined;

          return (
            <div key={node.id} className="flex items-center gap-3">
              {index > 0 ? (
                connectsPrevious ? (
                  <ArrowRight
                    size={18}
                    className="shrink-0 text-white/30"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="w-[18px] shrink-0" aria-hidden="true" />
                )
              ) : null}
              <button
                type="button"
                onClick={() => onSelectNode(node.id)}
                aria-pressed={selectedNodeId === node.id}
                className={`flex h-28 w-52 shrink-0 flex-col rounded-lg border p-3 text-left transition focus-visible:ring-2 focus-visible:ring-white/50 ${
                  selectedNodeId === node.id
                    ? "border-[#8b5cf6]/60 bg-[#8b5cf6]/10"
                    : "border-white/10 bg-zinc-950 hover:border-white/25"
                }`}
              >
                <span
                  className="mb-2 flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-white/5"
                  style={{ color: accent }}
                >
                  <Icon size={16} aria-hidden="true" />
                </span>
                <span className="text-[10px] uppercase text-white/40">
                  {node.type}
                </span>
                <span className="mt-0.5 line-clamp-1 text-sm font-medium text-white">
                  {node.label || "Nodo"}
                </span>
                {summary ? (
                  <span className="mt-1 line-clamp-1 text-xs text-white/45">
                    {summary}
                  </span>
                ) : null}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}











