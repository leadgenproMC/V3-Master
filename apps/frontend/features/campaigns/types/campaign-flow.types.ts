export type NodeType =
  | "start"
  | "email"
  | "whatsapp"
  | "social"
  | "wait"
  | "decision"
  | "end"
  | "action";

export type MarketingChannel =
  | "email"
  | "whatsapp"
  | "social";

export type CampaignFlowChannel =
  | MarketingChannel
  | "multi";

import type { RichTextDocument } from "./rich-document.types";

export interface BaseFlowNode {
  id: string;
  label: string;
  iconId?: string;
  x: number;
  y: number;
}

export interface StartFlowNode extends BaseFlowNode {
  type: "start";
  config: {};
  connections: {
    next?: string;
  };
}

export interface EmailFlowNode extends BaseFlowNode {
  type: "email";
  config: {
    subject?: string;
    body?: string;
    richDocument?: RichTextDocument;
    template?: string;
    delay?: number;
    imageAssetId?: string;
    imageAlt?: string;
    logoAssetId?: string;
    termsUrl?: string;
    termsText?: string;
    privacyUrl?: string;
    unsubscribeEnabled?: boolean;
  };
  connections: {
    next?: string;
  };
}

export interface WhatsAppFlowNode extends BaseFlowNode {
  type: "whatsapp";
  config: {
    message?: string;
    richDocument?: RichTextDocument;
    mediaUrl?: string;
    imageAssetId?: string;
    imageAlt?: string;
    logoAssetId?: string;
    termsUrl?: string;
    termsText?: string;
    privacyUrl?: string;
    unsubscribeEnabled?: boolean;
  };
  connections: { next?: string };
}

export interface SocialFlowNode extends BaseFlowNode {
  type: "social";
  config: {
    platform?: "linkedin" | "twitter" | "instagram" | "facebook";
    content?: string;
    richDocument?: RichTextDocument;
    imageAssetId?: string;
    imageAlt?: string;
    logoAssetId?: string;
    termsUrl?: string;
    termsText?: string;
    privacyUrl?: string;
    unsubscribeEnabled?: boolean;
  };
  connections: { next?: string };
}

export interface WaitFlowNode extends BaseFlowNode {
  type: "wait";
  config: {
    days?: number;
    waitCondition?: "days" | "user_action";
  };
  connections: {
    next?: string;
  };
}

export interface DecisionFlowNode extends BaseFlowNode {
  type: "decision";
  config: {
    condition?: string;
    trueLabel?: string;
    falseLabel?: string;
  };
  connections: {
    true?: string;
    false?: string;
  };
}

export interface ActionFlowNode extends BaseFlowNode {
  type: "action";
  config: {
    action?: string;
  };
  connections: {
    next?: string;
  };
}

export interface EndFlowNode extends BaseFlowNode {
  type: "end";
  config: {};
  connections: {};
}

export type FlowNode =
  | StartFlowNode
  | EmailFlowNode
  | WhatsAppFlowNode
  | SocialFlowNode
  | WaitFlowNode
  | DecisionFlowNode
  | ActionFlowNode
  | EndFlowNode;

export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

export interface CampaignFlow {
  id: string;
  name: string;
  description?: string;
  channel: CampaignFlowChannel;
  nodes: FlowNode[];
  edges: FlowEdge[];
  createdAt: Date;
  updatedAt: Date;
}

