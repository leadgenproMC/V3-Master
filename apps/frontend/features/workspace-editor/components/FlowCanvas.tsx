"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Trash2 } from "lucide-react";

import type { CampaignFlow, FlowNode } from "@/features/campaigns/types/campaign-flow.types";
import { NODE_PALETTE } from "../types/flow.types";

interface FlowCanvasProps {
  flow: CampaignFlow;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onMoveNode: (nodeId: string, x: number, y: number) => void;
  onConnectNodes: (fromNodeId: string, toNodeId: string) => void;
  onDeleteEdge: (fromNodeId: string, toNodeId: string) => void;
}

const DRAG_THRESHOLD = 6;
const DEFAULT_NODE_WIDTH = 200;
const DEFAULT_NODE_HEIGHT = 112;

const getResponsiveNodeSize = () => {
  if (typeof window === "undefined") {
    return {
      width: DEFAULT_NODE_WIDTH,
      height: DEFAULT_NODE_HEIGHT,
    };
  }

  if (window.innerWidth < 420) {
    return {
      width: 148,
      height: 88,
    };
  }

  if (window.innerWidth < 768) {
    return {
      width: 172,
      height: 98,
    };
  }

  if (window.innerWidth < 1024) {
    return {
      width: 186,
      height: 106,
    };
  }

  return {
    width: DEFAULT_NODE_WIDTH,
    height: DEFAULT_NODE_HEIGHT,
  };
};

export default function FlowCanvas({
  flow,
  selectedNodeId,
  onSelectNode,
  onMoveNode,
  onConnectNodes,
  onDeleteEdge,
}: FlowCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);

  const pendingDragRef = useRef<{
    nodeId: string;
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const activeDragRef = useRef<string | null>(null);

  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [nodeSize, setNodeSize] = useState<{
    width: number;
    height: number;
  }>(() => ({
    width: DEFAULT_NODE_WIDTH,
    height: DEFAULT_NODE_HEIGHT,
  }));
  const [activePointerScope, setActivePointerScope] = useState<
    "drag" | "connect" | null
  >(null);
  const [connecting, setConnecting] = useState<{
    from: string;
    startX: number;
    startY: number;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    const handleResize = () => setNodeSize(getResponsiveNodeSize());

    handleResize();
    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!activePointerScope) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (activePointerScope === "drag") {
        const pending = pendingDragRef.current;

        if (!pending || pending.pointerId !== event.pointerId) {
          return;
        }

        const point = getCanvasPoint(event.clientX, event.clientY);

        if (!point) {
          return;
        }

        const x = Math.max(0, point.x - pending.offsetX);
        const y = Math.max(0, point.y - pending.offsetY);

        onMoveNode(pending.nodeId, x, y);
        return;
      }

      if (!connecting) {
        return;
      }

      const point = getCanvasPoint(event.clientX, event.clientY);

      if (!point) {
        return;
      }

      setConnecting((current) =>
        current
          ? {
              ...current,
              x: point.x,
              y: point.y,
            }
          : null
      );
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (activePointerScope === "drag") {
        pendingDragRef.current = null;
        activeDragRef.current = null;
        setDraggingNodeId(null);
      }

      if (activePointerScope === "connect" && connecting) {
        const element = document
          .elementFromPoint(event.clientX, event.clientY)
          ?.closest("[data-node-id]") as HTMLElement | null;

        const toNodeId = element?.dataset.nodeId;

        if (toNodeId && connecting.from !== toNodeId) {
          onConnectNodes(connecting.from, toNodeId);
        }

        setConnecting(null);
      }

      setActivePointerScope(null);
    };

    const handlePointerCancel = () => {
      if (activePointerScope === "drag") {
        pendingDragRef.current = null;
        activeDragRef.current = null;
        setDraggingNodeId(null);
      }

      if (activePointerScope === "connect" && connecting) {
        setConnecting(null);
      }

      setActivePointerScope(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, [activePointerScope, connecting, onConnectNodes, onMoveNode]);

  const NODE_WIDTH = nodeSize.width;
  const NODE_HEIGHT = nodeSize.height;

  const [selectedEdgeKey, setSelectedEdgeKey] = useState<string | null>(
    null
  );

  const getNodePalette = (nodeType: FlowNode["type"]) => {
    return NODE_PALETTE.find((node) => node.type === nodeType);
  };

  const getNodeIcon = (nodeType: FlowNode["type"]) => {
    return getNodePalette(nodeType)?.icon;
  };

  const getNodeAccent = (nodeType: FlowNode["type"]) => {
    switch (nodeType) {
      case "start":
        return "#0CB740";
      case "end":
        return "#0CB740";
      case "email":
        return "#6000CF";
      case "whatsapp":
        return "#0CB740";
      case "social":
        return "#6000CF";
      case "wait":
        return "#8B5CF6";
      case "decision":
        return "#A855F7";
      case "action":
        return "#6000CF";
      default:
        return "#6000CF";
    }
  };

  const getCanvasPoint = (
    clientX: number,
    clientY: number
  ) => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return null;
    }

    const rect = canvas.getBoundingClientRect();

    return {
      x: clientX - rect.left + canvas.scrollLeft,
      y: clientY - rect.top + canvas.scrollTop,
    };
  };

  const handleNodePointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
    nodeId: string
  ) => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const node = flow.nodes.find((item) => item.id === nodeId);

    if (!node) {
      return;
    }

    const point = getCanvasPoint(event.clientX, event.clientY);

    if (!point) {
      return;
    }

    onSelectNode(nodeId);

    pendingDragRef.current = {
      nodeId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: point.x - node.x,
      offsetY: point.y - node.y,
    };

    setActivePointerScope("drag");
    setDraggingNodeId(nodeId);
  };

  const handleConnectStart = (
    event: React.PointerEvent<HTMLButtonElement>,
    nodeId: string
  ) => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const nodeElement = (
      event.currentTarget as HTMLElement
    ).closest("[data-node-id]");

    const canvas = canvasRef.current;

    if (!nodeElement || !canvas) {
      return;
    }

    const nodeRect = nodeElement.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();

    const startX =
      nodeRect.left -
      canvasRect.left +
      canvas.scrollLeft +
      nodeRect.width / 2;

    const startY =
      nodeRect.bottom -
      canvasRect.top +
      canvas.scrollTop;

    setConnecting({
      from: nodeId,
      startX,
      startY,
      x: startX,
      y: startY,
    });
    setActivePointerScope("connect");
  };

  const handleCanvasClick = () => {
    if (connecting) {
      setConnecting(null);
      return;
    }

    onSelectNode(null);
  };

  const workspaceWidth = Math.max(
    1200,
    ...flow.nodes.map((node) => node.x + NODE_WIDTH + 120)
  );

  const workspaceHeight = Math.max(
    900,
    ...flow.nodes.map((node) => node.y + NODE_HEIGHT + 120)
  );
  return (
    <div
      ref={canvasRef}
      onClick={handleCanvasClick}
      role="region"
      aria-label="Lienzo del flujo"
      tabIndex={0}
        className="
          flow-canvas-scroll
          relative
          h-full
          min-h-0
          w-full
          overflow-scroll
          overscroll-contain
          we-scrollbar-dark
          touch-pan-x
          touch-pan-y
          focus-visible:outline
          focus-visible:outline-1
          focus-visible:outline-white/30
          rounded-xl
          border
          border-white/[0.06]
          bg-[#09090b]
        "
    >
      <div
        className="relative shrink-0"
        style={{
          width: workspaceWidth,
          height: workspaceHeight,
        }}
      >
      <div
        className="
          pointer-events-none
          absolute
          inset-0
          opacity-40
          [background-image:radial-gradient(rgba(255,255,255,0.12)_1px,transparent_1px)]
          [background-size:24px_24px]
        "
      />

      <svg
        className="pointer-events-none absolute left-0 top-0 h-full w-full"
        style={{
          minWidth: "100%",
          minHeight: "100%",
        }}
      >
        <defs>
          <marker
            id="flow-arrowhead"
            markerWidth="9"
            markerHeight="9"
            refX="8"
            refY="4.5"
            orient="auto"
          >
            <path
              d="M0,0 L9,4.5 L0,9 Z"
              fill="rgba(255,255,255,0.28)"
            />
          </marker>
        </defs>

        {flow.edges.map((edge) => {
          const fromNode = flow.nodes.find(
            (node) => node.id === edge.from
          );

          const toNode = flow.nodes.find(
            (node) => node.id === edge.to
          );

          if (!fromNode || !toNode) {
            return null;
          }

          const startX = fromNode.x + NODE_WIDTH / 2;
          const startY = fromNode.y + NODE_HEIGHT;
          const endX = toNode.x + NODE_WIDTH / 2;
          const endY = toNode.y;

          const middleY = startY + (endY - startY) / 2;

          return (
            (() => {
              const edgeKey = `${edge.from}-${edge.to}`;
              const isSelected = selectedEdgeKey === edgeKey;

              const path = `
                M ${startX} ${startY}
                C ${startX} ${middleY},
                  ${endX} ${middleY},
                  ${endX} ${endY}
              `;

              return (
                <g key={edgeKey}>
                  <path
                    d={path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="16"
                    pointerEvents="stroke"
                    className="pointer-events-auto cursor-pointer"
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedEdgeKey(edgeKey);
                    }}
                  />

                  <path
                    d={path}
                    fill="none"
                    stroke={
                      isSelected
                        ? "rgba(96,0,207,0.65)"
                        : "rgba(255,255,255,0.18)"
                    }
                    strokeWidth={isSelected ? 3 : 2}
                    markerEnd="url(#flow-arrowhead)"
                    pointerEvents="none"
                  />

                  {edge.label && (
                    <text
                      x={(startX + endX) / 2}
                      y={middleY - 6}
                      fill={
                        isSelected
                          ? "rgba(96,0,207,0.85)"
                          : "rgba(255,255,255,0.42)"
                      }
                      fontSize="11"
                      textAnchor="middle"
                      pointerEvents="none"
                    >
                      {edge.label}
                    </text>
                  )}

                  {isSelected && (
                    <g
                      className="pointer-events-auto cursor-pointer"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDeleteEdge(edge.from, edge.to);
                        setSelectedEdgeKey(null);
                      }}
                    >
                      <circle
                        cx={(startX + endX) / 2}
                        cy={middleY}
                        r="13"
                        fill="#111113"
                        stroke="rgba(96,0,207,0.65)"
                        strokeWidth="1.5"
                      />
                      <foreignObject
                        x={(startX + endX) / 2 - 8}
                        y={middleY - 8}
                        width="16"
                        height="16"
                      >
                        <div className="flex h-4 w-4 items-center justify-center text-red-400">
                          <Trash2 size={11} />
                        </div>
                      </foreignObject>
                    </g>
                  )}
                </g>
              );
            })()
          );
        })}

        {connecting && (
          <path
            d={`
              M ${connecting.startX} ${connecting.startY}
              C ${connecting.startX} ${(connecting.startY + connecting.y) / 2},
                ${connecting.x} ${(connecting.startY + connecting.y) / 2},
                ${connecting.x} ${connecting.y}
            `}
            fill="none"
            stroke="#6000CF"
            strokeWidth="2"
            strokeDasharray="6 5"
            opacity="0.8"
          />
        )}
      </svg>

      {flow.nodes.map((node) => {
        const accent = getNodeAccent(node.type);
        const palette = getNodePalette(node.type);
        const Icon = palette?.icon;

        const isSelected = selectedNodeId === node.id;
        const isDragging = draggingNodeId === node.id;

        return (
          <div
            key={node.id}
            data-node-id={node.id}
            className={`
              absolute
              ${isSelected ? "z-20" : "z-10"}
            `}
            style={{
              transform: `translate(${node.x}px, ${node.y}px)`,
            }}
          >
            <div
              onPointerDown={(event) =>
                handleNodePointerDown(event, node.id)
              }
              onClick={(event) => {
                event.stopPropagation();
                onSelectNode(node.id);
              }}
              className={`
                group
                relative
                flex
                select-none
                flex-col
                overflow-visible
                rounded-2xl
                border
                bg-[#111113]/95
                shadow-xl
                backdrop-blur
                transition-[border-color,box-shadow,transform]
                duration-200
                ${
                  isSelected
                    ? "border-[#6000CF] shadow-[0_0_0_1px_rgba(96,0,207,0.35),0_12px_30px_rgba(0,0,0,0.35)]"
                    : "border-white/[0.08] hover:border-white/[0.18]"
                }
                ${
                  isDragging
                    ? "cursor-grabbing scale-[1.02]"
                    : "cursor-grab"
                }
              `}
              style={{
                width: `${NODE_WIDTH}px`,
                height: `${NODE_HEIGHT}px`,
              }}
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-1"
                style={{
                  backgroundColor: accent,
                  opacity: isSelected ? 1 : 0.65,
                }}
              />

              <div className="flex min-h-0 flex-1 flex-col p-3">
                <div className="flex items-center gap-2">
                  <div
                    className="pointer-events-none absolute left-1/2 top-0 z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-10 items-center justify-center rounded-lg border bg-[#111113] shadow-lg after:absolute after:left-1/2 after:top-7 after:h-3 after:w-px after:-translate-x-1/2 after:bg-white/[0.12]"
                    style={{
                      borderColor: isSelected
                        ? `${accent}66`
                        : "rgba(255,255,255,0.08)",
                      color: accent,
                    }}
                  >
                    {Icon ? (
                      <Icon
                        size={14}
                        strokeWidth={1.8}
                      />
                    ) : null}
                  </div>

                  <p className="min-w-0 truncate text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45">
                    {palette?.label || node.type}
                  </p>

                  {isSelected && (
                    <span
                      className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: accent,
                        boxShadow: `0 0 10px ${accent}`,
                      }}
                    />
                  )}
                </div>

                <div className="mt-4 flex min-h-0 flex-1 items-center text-left">
                  <p className="line-clamp-2 text-[12px] font-semibold leading-snug text-white/90">
                    {node.label}
                  </p>
                </div>
              </div>
            </div>
            {node.type !== "end" && (
              <button
                type="button"
                onPointerDown={(event) =>
                  handleConnectStart(event, node.id)
                }
                className="
                  absolute
                  -bottom-3
                  left-1/2
                  flex
                  h-7
                  w-7
                  -translate-x-1/2
                  items-center
                  justify-center
                  rounded-full
                  border
                  border-white/[0.12]
                  bg-[#111113]
                  text-white/45
                  shadow-lg
                  transition
                  hover:border-[#6000CF]/60
                  hover:text-[#6000CF]
                "
                title="Conectar con otro paso"
                aria-label="Conectar con otro paso"
              >
                <ChevronDown size={13} />
              </button>
            )}


          </div>
        );
      })}

      {flow.nodes.length <= 2 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center">
          <div className="max-w-xs rounded-xl border border-white/[0.06] bg-white/[0.02] px-5 py-4 backdrop-blur-sm">
            <p className="text-sm font-medium text-white/60">
              Construye tu estrategia
            </p>
            <p className="mt-1 text-xs leading-5 text-white/35">
              Añade pasos y conéctalos para crear el viaje del prospecto.
            </p>
          </div>
        </div>
      )}
      </div>
      </div>
  );
}














