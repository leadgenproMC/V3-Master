"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";

import type { NodeType } from "@/features/campaigns/types/campaign-flow.types";
import type { NodePaletteItem } from "../types/flow.types";
import { NODE_PALETTE } from "../types/flow.types";

interface NodePaletteProps {
  onSelectNode: (nodeType: NodeType) => void;
}

const accentClasses: Record<NodePaletteItem["accent"], string> = {
  purple: "text-[#6000CF]",
  green: "text-[#0CB740]",
};

const accentBorderClasses: Record<NodePaletteItem["accent"], string> = {
  purple: "border-[#6000CF]/35",
  green: "border-[#0CB740]/35",
};

const accentGlowClasses: Record<NodePaletteItem["accent"], string> = {
  purple: "bg-[#6000CF]/[0.06]",
  green: "bg-[#0CB740]/[0.06]",
};

export default function NodePalette({ onSelectNode }: NodePaletteProps) {
  const [selectedType, setSelectedType] = useState<NodeType | null>(null);

  function handleSelectNode(nodeType: NodeType) {
    setSelectedType(nodeType);
    onSelectNode(nodeType);
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1">
      {NODE_PALETTE.map((node) => {
        const Icon = node.icon;
        const isSelected = selectedType === node.type;

        return (
          <button
            key={node.type}
            type="button"
            onClick={() => handleSelectNode(node.type)}
            className={`
              group
              relative
              flex
              min-h-16
              items-center
              gap-3
              overflow-hidden
              rounded-xl
              border
              bg-white/[0.018]
              px-3
              py-2
              text-left
              transition-all
              duration-200
              active:scale-[0.98]
              ${
                isSelected
                  ? `${accentBorderClasses[node.accent]} ${accentGlowClasses[node.accent]}`
                  : "border-white/[0.07] hover:border-white/[0.16] hover:bg-white/[0.035]"
              }
            `}
          >
            <span
              className={`
                pointer-events-none
                absolute
                inset-y-2
                left-0
                w-px
                rounded-full
                transition-all
                duration-200
                ${
                  isSelected
                    ? `${accentClasses[node.accent]} opacity-100`
                    : "bg-white/20 opacity-0 group-hover:opacity-60"
                }
              `}
              style={
                isSelected
                  ? {
                      backgroundColor:
                        node.accent === "green"
                          ? "#0CB740"
                          : "#6000CF",
                    }
                  : undefined
              }
            />

            <span
              className={`
                flex
                h-8
                w-8
                shrink-0
                items-center
                justify-center
                rounded-xl
                border
                bg-white/[0.025]
                transition-all
                duration-200
                ${
                  isSelected
                    ? "border-white/[0.14] bg-white/[0.045]"
                    : "border-white/[0.07] group-hover:border-white/[0.12] group-hover:bg-white/[0.04]"
                }
              `}
            >
              <Icon
                size={14}
                strokeWidth={1.8}
                className={`
                  transition-all
                  duration-200
                  ${
                    isSelected
                      ? accentClasses[node.accent]
                      : "text-white/50 group-hover:text-white/80"
                  }
                `}
              />
            </span>

            <span className="min-w-0 flex-1">
              <span
                className={`
                  block
                  truncate
                  text-sm
                  font-medium
                  transition-colors
                  duration-200
                  ${
                    isSelected
                      ? "text-white"
                      : "text-white/65 group-hover:text-white"
                  }
                `}
              >
                {node.label}
              </span>

              <span
                className={`
                  mt-0.5
                  block
                  truncate
                  text-[10px]
                  uppercase
                  tracking-[0.12em]
                  transition-opacity
                  duration-200
                  ${
                    isSelected
                      ? "opacity-100"
                      : "opacity-0 group-hover:opacity-70"
                  }
                  text-white/35
                `}
              >
                Añadir al flujo
              </span>
            </span>

            <span
              className={`
                flex
                h-7
                w-7
                shrink-0
                items-center
                justify-center
                rounded-lg
                border
                transition-all
                duration-200
                ${
                  isSelected
                    ? "border-white/[0.12] bg-white/[0.035]"
                    : "border-transparent"
                }
              `}
            >
              {isSelected ? (
                <Check
                  size={14}
                  className={accentClasses[node.accent]}
                  strokeWidth={2}
                />
              ) : (
                <Plus
                  size={14}
                  className="text-white/25 transition-colors duration-200 group-hover:text-white/60"
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

