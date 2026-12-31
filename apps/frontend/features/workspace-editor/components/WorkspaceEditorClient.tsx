"use client";


import { useCallback, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import type { GeneratedContent } from "@/core/ai-engine/contracts/content-generation.contract";
import type { ResolvedCampaignDraftContext } from "@/features/workspace-editor/services/resolve-campaign-draft-context.service";

import type {
  CampaignFlow,
  FlowEdge,
  FlowNode,
  NodeType,
} from "@/features/campaigns/types/campaign-flow.types";

import { CampaignFlowSchema } from "@/features/campaigns/validation/campaign-flow.schema";
import type {
  FlowNodeUpdate,
  FlowTemplate,
} from "../types/flow.types";
import { FLOW_TEMPLATES, NODE_PALETTE } from "../types/flow.types";
import FlowCanvas from "./FlowCanvas";
import NodeEditor from "./NodeEditor";
import NodePalette from "./NodePalette";

interface WorkspaceEditorClientProps {
  workspaceId: string;
  locale: string;
  campaignId?: string;
  initialFlow?: CampaignFlow | null;
  initialSelectedNodeId?: string | null;
  resolvedCampaignDraftContext?: ResolvedCampaignDraftContext;
  dictionary: {
    title: string;
    modify: string;
    back: string;
    backCampaign: string;
    notFound: string;
    notFoundDesc: string;
    save: string;
    saving: string;
    viewCampaigns: string;
    nodes: string;
    nodesDesc: string;
    templates: string;
    editor: string;
    editorDesc: string;
    noNode: string;
    noNodeDesc: string;
    closeEditor: string;
    resizeEditor: string;
    resizeNodes: string;
    resizeWorkflow: string;
    aiAssistant: string;
    newFlowName: string;
    startNodeLabel: string;
    endNodeLabel: string;
    nodeLabel: string;
    nodeEditor: {
      terms: string;
      privacy: string;
      placeholderTerms: string;
      placeholderPrivacy: string;
      socialPlatformWarning: string;
    };
  };
}

const createInitialFlow = (
  dictionary: {
    newFlowName: string;
    startNodeLabel: string;
    endNodeLabel: string;
  },
): CampaignFlow => ({
  id: `flow_${Date.now()}`,
    name: dictionary.newFlowName,
  channel: "multi",
  nodes: [
    {
      id: "start",
      type: "start",
      label: dictionary.startNodeLabel,
      x: 80,
      y: 60,
      config: {},
          connections: {},
    },
    {
      id: "end",
      type: "end",
      label: dictionary.endNodeLabel,
      x: 80,
      y: 500,
      config: {},
          connections: {},
    },
  ],
  edges: [],
  createdAt: new Date(),
  updatedAt: new Date(),
});

const hydrateCampaignFlow = (
  storedFlow: CampaignFlow
): CampaignFlow => {
  return CampaignFlowSchema.parse(storedFlow) as CampaignFlow;
};
export default function WorkspaceEditorClient({
  workspaceId,
  locale,
  campaignId,
  initialFlow,
  initialSelectedNodeId,
  resolvedCampaignDraftContext,
  dictionary,
}: WorkspaceEditorClientProps) {
  const router = useRouter();

  const [flow, setFlow] = useState<CampaignFlow>(() =>
  initialFlow
    ? hydrateCampaignFlow(initialFlow)
    : createInitialFlow(dictionary)
);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() =>
    initialFlow?.nodes.some((node) => node.id === initialSelectedNodeId)
      ? initialSelectedNodeId ?? null
      : null
  );

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [desktopPanelSizes, setDesktopPanelSizes] = useState({
    palette: 256,
    editor: 352,
  });

  const desktopResizeRef = useRef<{
    panel: "palette" | "editor";
    pointerId: number;
    startX: number;
    startSize: number;
  } | null>(null);
  const [nodeEditorSheetHeight, setNodeEditorSheetHeight] =
    useState(50);

  const nodeEditorSheetResizeRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
  } | null>(null);
  const handleDesktopResizeStart = useCallback(
    (
      event: PointerEvent<HTMLDivElement>,
      panel: "palette" | "editor"
    ) => {
      event.preventDefault();

      desktopResizeRef.current = {
        panel,
        pointerId: event.pointerId,
        startX: event.clientX,
        startSize: desktopPanelSizes[panel],
      };

      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [desktopPanelSizes]
  );

  const handleDesktopResizeMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const resize = desktopResizeRef.current;

      if (!resize) {
        return;
      }

      const delta = event.clientX - resize.startX;
      console.log("[DESKTOP RESIZE]", {
        panel: resize.panel,
        delta,
        startSize: resize.startSize,
      });

      setDesktopPanelSizes((current) => {
        if (resize.panel === "palette") {
          return {
            ...current,
            palette: Math.min(
              420,
              Math.max(192, resize.startSize + delta)
            ),
          };
        }

        return {
          ...current,
          editor: Math.min(
            520,
            Math.max(280, resize.startSize - delta)
          ),
        };
      });
    },
    []
  );

  const handleDesktopResizeEnd = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      desktopResizeRef.current = null;

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    []
  );

  const handleNodeEditorSheetPointerDown = useCallback(
    (
      event: PointerEvent<HTMLDivElement>
    ) => {
      nodeEditorSheetResizeRef.current = {
        pointerId: event.pointerId,
        startY: event.clientY,
        startHeight: nodeEditorSheetHeight,
      };

      event.currentTarget.setPointerCapture(
        event.pointerId
      );
    },
    [nodeEditorSheetHeight]
  );

  const handleNodeEditorSheetPointerMove = useCallback(
    (
      event: PointerEvent<HTMLDivElement>
    ) => {
      const resize =
        nodeEditorSheetResizeRef.current;

      if (!resize) {
        return;
      }

      const viewportHeight = window.innerHeight;

      if (!viewportHeight) {
        return;
      }

      const deltaY =
        resize.startY - event.clientY;

      const deltaHeight =
        (deltaY / viewportHeight) * 100;

      const nextHeight = Math.min(
        90,
        Math.max(
          20,
          resize.startHeight + deltaHeight
        )
      );

      setNodeEditorSheetHeight(nextHeight);
    },
    []
  );

  const handleNodeEditorSheetPointerUp = useCallback(
    (
      event: PointerEvent<HTMLDivElement>
    ) => {
      if (!nodeEditorSheetResizeRef.current) {
        return;
      }

      if (
        event.currentTarget.hasPointerCapture(
          event.pointerId
        )
      ) {
        event.currentTarget.releasePointerCapture(
          event.pointerId
        );
      }

      nodeEditorSheetResizeRef.current = null;
    },
    []
  );
  const handleAddNode = useCallback((nodeType: NodeType) => {
    if (nodeType === "start" || nodeType === "end") {
      return;
    }

    const paletteNode = NODE_PALETTE.find(
      (node) => node.type === nodeType
    );

    const contentNodeCount = flow.nodes.filter(
      (node) =>
        node.type !== "start" &&
        node.type !== "end"
    ).length;
    const baseNode = {
      id: `node_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      label: paletteNode?.label ?? nodeType,
      x: 80,
      y: 620 + contentNodeCount * 180,
    };

    const newNode: FlowNode = (() => {
      switch (nodeType) {
        case "email":
          return {
            ...baseNode,
            type: "email",
            config: {},
            connections: {},
          };

        case "whatsapp":
          return {
            ...baseNode,
            type: "whatsapp",
            config: {},
            connections: {},
          };

        case "social":
          return {
            ...baseNode,
            type: "social",
            config: {},
            connections: {},
          };

        case "wait":
          return {
            ...baseNode,
            type: "wait",
            config: {},
            connections: {},
          };

        case "decision":
          return {
            ...baseNode,
            type: "decision",
            config: {},
            connections: {},
          };

        case "action":
          return {
            ...baseNode,
            type: "action",
            config: {},
            connections: {},
          };
      }
    })();

    setFlow((prev) => ({
      ...prev,
      nodes: [...prev.nodes, newNode],
      updatedAt: new Date(),
    }));

    setSelectedNodeId(newNode.id);
  }, [flow.nodes, setSelectedNodeId]);

  const handleMoveNode = useCallback(
    (nodeId: string, x: number, y: number) => {
      setFlow((prev) => ({
        ...prev,
        nodes: prev.nodes.map((node) =>
          node.id === nodeId ? { ...node, x, y } : node
        ),
        updatedAt: new Date(),
      }));
    },
    []
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, update: FlowNodeUpdate) => {
      setFlow((prev) => ({
        ...prev,
        nodes: prev.nodes.map((node) => {
          if (node.id !== nodeId) {
            return node;
          }

          if ("label" in update) {
            return {
              ...node,
              label: update.label,
            };
          }

          switch (update.type) {
            case "start":
              if (node.type !== "start") {
                return node;
              }

              return {
                ...node,
                config: update.config,
              };

            case "email":
              if (node.type !== "email") {
                return node;
              }

              return {
                ...node,
                config: update.config,
              };

            case "whatsapp":
              if (node.type !== "whatsapp") {
                return node;
              }

              return {
                ...node,
                config: update.config,
              };

            case "social":
              if (node.type !== "social") {
                return node;
              }

              return {
                ...node,
                config: update.config,
              };

            case "wait":
              if (node.type !== "wait") {
                return node;
              }

              return {
                ...node,
                config: update.config,
              };

            case "decision":
              if (node.type !== "decision") {
                return node;
              }

              return {
                ...node,
                config: update.config,
              };

            case "action":
              if (node.type !== "action") {
                return node;
              }

              return {
                ...node,
                config: update.config,
              };

            case "end":
              if (node.type !== "end") {
                return node;
              }

              return {
                ...node,
                config: update.config,
              };
          }
        }),
        updatedAt: new Date(),
      }));
    },
    []
  );

  const handleDeleteNode = useCallback((nodeId: string) => {
    if (nodeId === "start" || nodeId === "end") {
      return;
    }

    setFlow((prev) => {
      const nodes = prev.nodes.filter((node) => node.id !== nodeId);

      const edges = prev.edges.filter(
        (edge) => edge.from !== nodeId && edge.to !== nodeId
      );

      const cleanedNodes = nodes.map((node) => ({
        ...node,
        connections: Object.fromEntries(
          Object.entries(node.connections).filter(
            ([, target]) => target !== nodeId
          )
        ),
      }));

      return {
        ...prev,
        nodes: cleanedNodes,
        edges,
        updatedAt: new Date(),
      };
    });

    setSelectedNodeId((current) =>
      current === nodeId ? null : current
    );
  }, [setSelectedNodeId]);

  const handleSelectNode = useCallback((nodeId: string | null) => {
    setSelectedNodeId(nodeId);

  }, [setSelectedNodeId]);

  const handleConnectNodes = useCallback(
    (fromId: string, toId: string) => {
      if (fromId === toId) {
        return;
      }

      setFlow((prev) => {
        const fromNode = prev.nodes.find((node) => node.id === fromId);
        const toNode = prev.nodes.find((node) => node.id === toId);

        if (!fromNode || !toNode) {
          return prev;
        }

        const existingEdge = prev.edges.find(
          (edge) => edge.from === fromId && edge.to === toId
        );

        if (existingEdge) {
          return prev;
        }

        if (fromNode.type === "end") {
          return prev;
        }

        if (fromNode.type === "decision") {
          if (fromNode.connections.true && fromNode.connections.false) {
            return prev;
          }

          const connectionKey = !fromNode.connections.true
            ? "true"
            : "false";

          const updatedNodes = prev.nodes.map((node) =>
            node.id === fromId
              ? {
                  ...node,
                  connections: {
                    ...node.connections,
                    [connectionKey]: toId,
                  },
                }
              : node
          );

          return {
            ...prev,
            nodes: updatedNodes,
            edges: [
              ...prev.edges,
              {
                from: fromId,
                to: toId,
                label:
                  connectionKey === "true"
                    ? fromNode.config.trueLabel || "SÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â­"
                    : fromNode.config.falseLabel || "No",
              },
            ],
            updatedAt: new Date(),
          };
        }

        if (fromNode.connections.next) {
          return prev;
        }

        const updatedNodes = prev.nodes.map((node) =>
          node.id === fromId
            ? {
                ...node,
                connections: {
                  ...node.connections,
                  next: toId,
                },
              }
            : node
        );

        return {
          ...prev,
          nodes: updatedNodes,
          edges: [
            ...prev.edges,
            {
              from: fromId,
              to: toId,
            },
          ],
          updatedAt: new Date(),
        };
      });
    },
    []
  );

  const handleDeleteEdge = useCallback(
    (fromId: string, toId: string) => {
      setFlow((prev) => {
        const edgeExists = prev.edges.some(
          (edge) => edge.from === fromId && edge.to === toId
        );

        if (!edgeExists) {
          return prev;
        }

        const updatedNodes = prev.nodes.map((node) => {
          if (node.id !== fromId) {
            return node;
          }

          if (node.type === "decision") {
            const connections = { ...node.connections };

            if (connections.true === toId) {
              delete connections.true;
            }

            if (connections.false === toId) {
              delete connections.false;
            }

            return {
              ...node,
              connections,
            };
          }

          if ("next" in node.connections && node.connections.next === toId) {
            return {
              ...node,
              connections: {},
            };
          }

          return node;
        });

        return {
          ...prev,
          nodes: updatedNodes,
          edges: prev.edges.filter(
            (edge) => !(edge.from === fromId && edge.to === toId)
          ),
          updatedAt: new Date(),
        };
      });
    },
    []
  );
  const handleLoadTemplate = useCallback(
    (templateKey: keyof typeof FLOW_TEMPLATES) => {
      const template: FlowTemplate = FLOW_TEMPLATES[templateKey];

      const generatedIds = template.nodes.map(
        (_, index) =>
          `node_${Date.now()}_${index}_${Math.random()
            .toString(36)
            .slice(2, 8)}`
      );

      const contentNodes: FlowNode[] = template.nodes.map((node, index) => {
        const nextId =
          index + 1 < template.nodes.length
            ? generatedIds[index + 1]
            : "end";

        const base = {
          id: generatedIds[index],
          label: node.label || dictionary.nodeLabel,
          x: node.x ?? 80,
          y: node.y ?? 160 + index * 100,
        };

        switch (node.type) {
          case "email":
            return {
              ...base,
              type: "email",
              config: node.config,
              connections: { next: nextId },
            };

          case "whatsapp":
            return {
              ...base,
              type: "whatsapp",
              config: node.config,
              connections: { next: nextId },
            };

          case "social":
            return {
              ...base,
              type: "social",
              config: node.config,
              connections: { next: nextId },
            };

          case "wait":
            return {
              ...base,
              type: "wait",
              config: node.config,
              connections: { next: nextId },
            };

          case "decision":
            throw new Error(
              "Template decision nodes require explicit branch connections."
            );

          case "action":
            return {
              ...base,
              type: "action",
              config: node.config,
              connections: { next: nextId },
            };

          case "start":
          case "end":
            throw new Error("Template content nodes cannot be start or end.");
        }
      });

      const startNode: FlowNode = {
        id: "start",
        type: "start",
      label: dictionary.startNodeLabel,
        x: 80,
        y: 60,
        config: {},
        connections: {
          next: contentNodes[0]?.id ?? "end",
        },
      };

      const endNode: FlowNode = {
        id: "end",
        type: "end",
      label: dictionary.endNodeLabel,
        x: 80,
        y: 60 + (contentNodes.length + 1) * 100,
        config: {},
        connections: {},
      };

      const nodes: FlowNode[] = [
        startNode,
        ...contentNodes,
        endNode,
      ];

      const edges: FlowEdge[] = nodes.slice(0, -1).map((node, index) => ({
        from: node.id,
        to: nodes[index + 1].id,
      }));

      setFlow({
        id: `flow_${Date.now()}`,
        name: template.name,
        channel:
          templateKey === "email_sequence"
            ? "email"
            : templateKey === "whatsapp_follow_up"
              ? "whatsapp"
              : "social",
        nodes,
        edges,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      setSelectedNodeId(null);
          },
    [setSelectedNodeId]
  );

  const handleSaveCampaign = useCallback(async () => {
    if (isSaving) {
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    const isEditing = Boolean(campaignId);

    try {
      const response = await fetch(
        isEditing
          ? `/api/campaigns/${campaignId}`
          : "/api/campaigns",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: flow.name,
            description: flow.description,
            channel: flow.channel,
            flow,
            ...(resolvedCampaignDraftContext && {
              sourceProspectWorkspaceId: resolvedCampaignDraftContext.prospectWorkspaceId,
              leadId: resolvedCampaignDraftContext.leadId,
              strategyResultId: resolvedCampaignDraftContext.strategyResultId,
              strategyOptionId: resolvedCampaignDraftContext.strategyOptionId,
            }),
          }),
        }
      );

      const result = await response.json();

      if (
        !response.ok ||
        !result.ok ||
        !result.campaign?.id
      ) {
        throw new Error(
          result.error ||
            (isEditing
              ? "ERROR_UPDATING_CAMPAIGN"
              : "ERROR_CREATING_CAMPAIGN")
        );
      }

      router.push(
        `/${locale}/workspace/${workspaceId}/campaign/${result.campaign.id}${
          selectedNodeId ? `?nodeId=${encodeURIComponent(selectedNodeId)}` : ""
        }`
      );
    } catch (error) {
      console.error(
        isEditing
          ? "UPDATE CAMPAIGN FROM WORKSPACE EDITOR ERROR"
          : "CREATE CAMPAIGN FROM WORKSPACE EDITOR ERROR",
        error
      );

      setSaveError(
        error instanceof Error
          ? error.message
          : isEditing
            ? "ERROR_UPDATING_CAMPAIGN"
            : "ERROR_CREATING_CAMPAIGN"
      );
    } finally {
      setIsSaving(false);
    }
  }, [
    campaignId,
    flow,
    isSaving,
    locale,
    resolvedCampaignDraftContext,
    router,
    selectedNodeId,
    workspaceId,
  ]);

  async function handleGenerateNodeContent(
    nodeId: string,
    instruction: string
  ): Promise<GeneratedContent> {
    const response = await fetch(
      "/api/workspace-editor/generate-content",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          flow,
          nodeId,
          instruction,
          ...(resolvedCampaignDraftContext && {
            workspaceId: resolvedCampaignDraftContext.workspaceId,
            prospectWorkspaceId: resolvedCampaignDraftContext.prospectWorkspaceId,
            leadId: resolvedCampaignDraftContext.leadId,
            strategyResultId: resolvedCampaignDraftContext.strategyResultId,
            strategyOptionId: resolvedCampaignDraftContext.strategyOptionId,
            channel: resolvedCampaignDraftContext.channel,
          }),
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok || !result.proposal) {
      throw new Error(
        result.error || "CAMPAIGN_CONTENT_GENERATION_FAILED"
      );
    }

    return result.proposal as GeneratedContent;
  }
  const selectedNode = flow.nodes.find(
    (node) => node.id === selectedNodeId
  );

const isFlowTemplateKey = (
    value: string
  ): value is keyof typeof FLOW_TEMPLATES => {
    return value in FLOW_TEMPLATES;
  };

  return (
    <>
      <style>
        {`
          .we-scrollbar-dark::-webkit-scrollbar {
            width: 6px;
            height: 6px;
          }
          .we-scrollbar-dark::-webkit-scrollbar-track {
            background: transparent;
          }
          .we-scrollbar-dark::-webkit-scrollbar-thumb {
            background: rgba(255, 255, 255, 0.12);
            border-radius: 3px;
          }
          .we-scrollbar-dark::-webkit-scrollbar-thumb:hover {
            background: rgba(255, 255, 255, 0.2);
          }
          .we-scrollbar-dark::-webkit-scrollbar-corner {
            background: transparent;
          }
          .we-scrollbar-dark {
            scrollbar-width: thin;
            scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
            overscroll-behavior: contain;
          }
        `}
      </style>
      <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden lg:h-[calc(100dvh-16rem)] lg:min-h-[32rem] max-lg:h-[calc(100dvh-8rem)] max-lg:min-h-[40rem]">
        <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
      <div
        className="
          grid
          h-full
          min-h-0
          min-w-0
          w-full
          grid-cols-1
          grid-rows-[minmax(200px,30dvh)_0.5rem_minmax(360px,1fr)_0.5rem_0px]
          gap-0
          overflow-hidden
          lg:grid-cols-[var(--workspace-editor-palette-width)_0.5rem_minmax(0,1fr)_0.5rem_var(--workspace-editor-editor-width)]
          lg:grid-rows-[1fr]
        "
        style={{
          "--workspace-editor-palette-width": `${desktopPanelSizes.palette}px`,
          "--workspace-editor-editor-width": `${desktopPanelSizes.editor}px`,
        } as CSSProperties}
      >
        <aside
          className={`
            fixed
            inset-x-0
            bottom-0
            z-50
            flex
            h-[var(--node-editor-sheet-height)]
            min-h-0
            min-w-0
            flex-col
            overflow-hidden
            rounded-t-2xl
            border-t
            border-white/10
            bg-[#09090b]
            shadow-2xl
            lg:static
            lg:z-auto
            lg:col-start-5
            lg:row-start-1
            lg:h-auto
            lg:rounded-xl
            lg:border
            lg:p-4
            lg:shadow-none
            lg:flex
          `}
          style={{
            "--node-editor-sheet-height": `${nodeEditorSheetHeight}vh`,
          } as CSSProperties}
        >
          <div className="mb-4 hidden shrink-0 lg:block">
            <h2 className="text-sm font-semibold text-white">
              {dictionary.editor}
            </h2>
            <p className="mt-1 text-xs text-white/50">
              {dictionary.editorDesc}
            </p>
          </div>

          <div
            role="separator"
            aria-label={dictionary.resizeEditor}
            aria-orientation="horizontal"
            onPointerDown={handleNodeEditorSheetPointerDown}
            onPointerMove={handleNodeEditorSheetPointerMove}
            onPointerUp={handleNodeEditorSheetPointerUp}
            onPointerCancel={handleNodeEditorSheetPointerUp}
            className="
              flex
              h-5
              shrink-0
              cursor-row-resize
              touch-none
              items-center
              justify-center
              lg:hidden
            "
          >
            <div className="h-1 w-12 rounded-full bg-white/15" />
          </div>

          <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-3 lg:hidden">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white">
                {dictionary.editor}
              </h2>
              <p className="mt-1 text-xs text-white/50">
                {dictionary.editorDesc}
              </p>
            </div>
            {selectedNode ? (
              <button
                type="button"
                aria-label={dictionary.aiAssistant}
                title={dictionary.aiAssistant}
                onClick={() =>
                  void handleGenerateNodeContent(selectedNode.id, "")
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/50"
              >
                <Zap size={18} />
              </button>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain we-scrollbar-dark px-4 pb-4 lg:px-0 lg:pb-0">
            {selectedNode ? (
              <NodeEditor
                node={selectedNode}
                onUpdate={(updates) =>
                  handleUpdateNode(selectedNode.id, updates)
                }
                onDelete={() => handleDeleteNode(selectedNode.id)}
                onGenerateContent={(instruction) =>
                  handleGenerateNodeContent(selectedNode.id, instruction)
                }
                dictionary={dictionary.nodeEditor}
              />
            ) : (
              <div
                className="
                  flex
                  min-h-full
                  items-center
                  justify-center
                  rounded-lg
                  border
                  border-dashed
                  border-white/10
                  px-6
                  text-center
                "
              >
                <div>
                  <p className="text-sm font-medium text-white/70">
                    {dictionary.noNode}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-white/40">
                    {dictionary.noNodeDesc}
                  </p>
                </div>
              </div>
            )}

            {saveError ? (
              <div className="mt-3 rounded-lg border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-300 lg:hidden">
                {saveError}
              </div>
            ) : null}
            <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-4 lg:hidden">
              <button
                type="button"
                onClick={handleSaveCampaign}
                disabled={isSaving}
                className="
                  flex
                  items-center
                  justify-center
                  rounded-lg
                  bg-[#6000fc]
                  px-4
                  py-2.5
                  text-sm
                  font-medium
                  text-white
                  transition
                  hover:bg-[#6d18ff]
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                "
              >
                {isSaving ? dictionary.saving : dictionary.save}
              </button>
              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/${locale}/workspace/${workspaceId}/campaign`
                  )
                }
                className="
                  flex
                  items-center
                  justify-center
                  rounded-lg
                  border
                  border-white/10
                  px-4
                  py-2.5
                  text-sm
                  text-white/70
                  transition
                  hover:bg-white/[0.04]
                  hover:text-white
                "
              >
                {dictionary.viewCampaigns}
              </button>
            </div>
          </div>

          {saveError ? (
            <div className="mt-3 hidden shrink-0 rounded-lg border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-300 lg:block">
              {saveError}
            </div>
          ) : null}
          <div className="mt-4 hidden shrink-0 flex-col gap-2 border-t border-white/10 pt-4 lg:flex">
            <button
              type="button"
              onClick={handleSaveCampaign}
              disabled={isSaving}
              className="
                flex
                items-center
                justify-center
                rounded-lg
                bg-[#6000fc]
                px-4
                py-2.5
                text-sm
                font-medium
                text-white
                transition
                hover:bg-[#6d18ff]
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              {isSaving ? dictionary.saving : dictionary.save}
            </button>
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/${locale}/workspace/${workspaceId}/campaign`
                )
              }
              className="
                flex
                items-center
                justify-center
                rounded-lg
                border
                border-white/10
                px-4
                py-2.5
                text-sm
                text-white/70
                transition
                hover:bg-white/[0.04]
                hover:text-white
              "
            >
              {dictionary.viewCampaigns}
            </button>
          </div>
        </aside>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={dictionary.resizeEditor}
          className="
            hidden
            lg:block
            touch-none
            bg-transparent
            lg:col-start-4
            lg:row-start-1
            lg:h-full
            lg:w-2
            lg:cursor-col-resize
          "
          onPointerDown={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              handleDesktopResizeStart(event, "editor");
            }
          }}
          onPointerMove={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              handleDesktopResizeMove(event);
            }
          }}
          onPointerUp={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              handleDesktopResizeEnd(event);
            }
          }}
          onPointerCancel={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              handleDesktopResizeEnd(event);
            }
          }}
        />

        <section
          className="
            row-start-3
            min-h-0
            min-w-0
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-[#09090b]
            lg:col-start-3
            lg:row-start-1
          "
        >
          <FlowCanvas
            flow={flow}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNode}
            onMoveNode={handleMoveNode}
            onConnectNodes={handleConnectNodes}
            onDeleteEdge={handleDeleteEdge}
          />
        </section>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={dictionary.resizeNodes}
          className="
            hidden
            lg:block
            touch-none
            bg-transparent
            lg:col-start-2
            lg:row-start-1
            lg:h-full
            lg:w-2
            lg:cursor-col-resize
          "
          onPointerDown={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              handleDesktopResizeStart(event, "palette");
              return;
            }


          }}
          onPointerMove={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              handleDesktopResizeMove(event);
              return;
            }


          }}
          onPointerUp={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              handleDesktopResizeEnd(event);
              return;
            }


          }}
          onPointerCancel={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              handleDesktopResizeEnd(event);
              return;
            }


          }}
        />

        <aside
          className="
            row-start-1
            flex
            min-h-0
            min-w-0
            flex-col
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-[#09090b]
            p-4
            lg:col-start-1
            lg:row-start-1
          "
        >
          <div className="mb-4 shrink-0">
          <h2 className="text-sm font-semibold text-white">
            {dictionary.nodes}
          </h2>
            <p className="mt-1 text-xs text-white/50">
              {dictionary.nodesDesc}
            </p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <NodePalette onSelectNode={handleAddNode} />

            <div className="mt-6 border-t border-white/10 pt-4">
              <h2 className="text-sm font-semibold text-white">
                {dictionary.templates}
              </h2>

              <div className="mt-3 space-y-2">
                {Object.entries(FLOW_TEMPLATES).map(
                  ([key, template]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (isFlowTemplateKey(key)) {
                          handleLoadTemplate(key);
                        }
                      }}
                      className="
                        flex
                        w-full
                        items-center
                        justify-between
                        rounded-lg
                        border
                        border-white/10
                        px-3
                        py-2
                        text-left
                        text-xs
                        text-white/70
                        transition
                        hover:border-white/20
                        hover:bg-white/[0.04]
                        hover:text-white
                      "
                    >
                      <span>{template.name}</span>
                      <Zap size={14} className="text-white/40" />
                    </button>
                  )
                )}
              </div>
            </div>

          </div>
        </aside>
      </div>
    </div>
    </div>
    </>
  );
}











