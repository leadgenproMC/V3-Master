import type { LucideIcon } from "lucide-react";

import {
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
  FlowNode,
  NodeType,
} from "@/features/campaigns/types/campaign-flow.types";
// Visual metadata for nodes available in the workspace editor.
export interface NodePaletteItem {
  type: NodeType;
  label: string;
  icon: LucideIcon;
  accent: "green" | "purple";
}

// Node palette available for the workspace editor.
export const NODE_PALETTE: NodePaletteItem[] = [
  {
    type: "start",
    label: "Inicio",
    icon: Play,
    accent: "green",
  },
  {
    type: "email",
    label: "Email",
    icon: Mail,
    accent: "purple",
  },
  {
    type: "whatsapp",
    label: "WhatsApp",
    icon: MessageCircle,
    accent: "green",
  },
  {
    type: "social",
    label: "Social",
    icon: Share2,
    accent: "purple",
  },
  {
    type: "wait",
    label: "Espera",
    icon: Clock3,
    accent: "purple",
  },
  {
    type: "decision",
    label: "Decisión",
    icon: GitBranch,
    accent: "purple",
  },
  {
    type: "action",
    label: "Acción",
    icon: Zap,
    accent: "purple",
  },
  {
    type: "end",
    label: "Fin",
    icon: Square,
    accent: "green",
  },
];

export type FlowNodeUpdate =
  | {
      label: string;
    }
  | {
      [T in FlowNode["type"]]: {
        type: T;
        config: Extract<FlowNode, { type: T }>["config"];
      };
    }[FlowNode["type"]];

export type FlowNodeTemplate =
  | {
      type: "start";
      label: string;
      x?: number;
      y?: number;
      config: Extract<FlowNode, { type: "start" }>["config"];
    }
  | {
      type: "email";
      label: string;
      x?: number;
      y?: number;
      config: Extract<FlowNode, { type: "email" }>["config"];
    }
  | {
      type: "whatsapp";
      label: string;
      x?: number;
      y?: number;
      config: Extract<FlowNode, { type: "whatsapp" }>["config"];
    }
  | {
      type: "social";
      label: string;
      x?: number;
      y?: number;
      config: Extract<FlowNode, { type: "social" }>["config"];
    }
  | {
      type: "wait";
      label: string;
      x?: number;
      y?: number;
      config: Extract<FlowNode, { type: "wait" }>["config"];
    }
  | {
      type: "decision";
      label: string;
      x?: number;
      y?: number;
      config: Extract<FlowNode, { type: "decision" }>["config"];
    }
  | {
      type: "action";
      label: string;
      x?: number;
      y?: number;
      config: Extract<FlowNode, { type: "action" }>["config"];
    }
  | {
      type: "end";
      label: string;
      x?: number;
      y?: number;
      config: Extract<FlowNode, { type: "end" }>["config"];
    };
export interface FlowTemplate {
  name: string;
  description: string;
  nodes: FlowNodeTemplate[];
}

export const FLOW_TEMPLATES = {
  email_sequence: {
    name: "Secuencia de Email",
    description: "Secuencia automatizada de emails",
    nodes: [
      {
        type: "email",
        label: "Email inicial",
        config: {
          subject: "",
          body: "",
        },
      },
      {
        type: "wait",
        label: "Esperar",
        config: {
          days: 2,
          waitCondition: "days" as const,
        },
      },
      {
        type: "email",
        label: "Follow-up",
        config: {
          subject: "",
          body: "",
        },
      },
    ],
  },
  whatsapp_follow_up: {
    name: "Follow-up WhatsApp",
    description: "Seguimiento mediante WhatsApp",
    nodes: [
      {
        type: "whatsapp",
        label: "WhatsApp inicial",
        config: {
          message: "",
        },
      },
      {
        type: "wait",
        label: "Esperar",
        config: {
          days: 1,
          waitCondition: "days" as const,
        },
      },
      {
        type: "whatsapp",
        label: "Follow-up",
        config: {
          message: "",
        },
      },
    ],
  },
  social_campaign: {
    name: "Campaña Social",
    description: "Secuencia de acciones para redes sociales",
    nodes: [
      {
        type: "social",
        label: "Publicación inicial",
        config: {
          platform: "linkedin" as const,
          content: "",
        },
      },
      {
        type: "wait",
        label: "Esperar",
        config: {
          days: 3,
          waitCondition: "days" as const,
        },
      },
      {
        type: "social",
        label: "Seguimiento social",
        config: {
          platform: "linkedin" as const,
          content: "",
        },
      },
    ],
  },
} satisfies Record<string, FlowTemplate>;












