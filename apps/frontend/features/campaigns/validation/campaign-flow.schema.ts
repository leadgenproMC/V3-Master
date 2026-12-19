import { z } from "zod";

import type { RichTextDocument } from "../types/rich-document.types";
import { RichTextDocumentDraftSchema } from "./rich-document.schema";

export const NodeTypeSchema = z.enum([
  "start",
  "email",
  "whatsapp",
  "social",
  "wait",
  "decision",
  "end",
  "action",
]);

export const MarketingChannelSchema = z.enum([
  "email",
  "whatsapp",
  "social",
]);

export const CampaignFlowChannelSchema = z.enum([
  "email",
  "whatsapp",
  "social",
  "multi",
]);

export const FlowNodeConfigSchema = z.looseObject({
  subject: z.string().optional(),
  body: z.string().optional(),
  richDocument: RichTextDocumentDraftSchema.optional(),
  template: z.string().optional(),
  delay: z.number().optional(),
  imageAssetId: z.string().optional(),
  imageAlt: z.string().optional(),
  logoAssetId: z.string().optional(),
  termsUrl: z.string().optional(),
  termsText: z.string().max(1000).optional(),
  privacyUrl: z.string().optional(),
  unsubscribeEnabled: z.boolean().optional(),
  message: z.string().optional(),
  mediaUrl: z.string().optional(),
  platform: z
    .enum([
      "linkedin",
      "twitter",
      "instagram",
      "facebook",
    ])
    .optional(),
  content: z.string().optional(),
  days: z.number().optional(),
  waitCondition: z
    .enum([
      "days",
      "user_action",
    ])
    .optional(),
  condition: z.string().optional(),
  trueLabel: z.string().optional(),
  falseLabel: z.string().optional(),
  action: z.string().optional(),
  params: z
    .record(
      z.string(),
      z.string()
    )
    .optional(),
});

export const FlowNodeConnectionsSchema =
  z.looseObject({
    next: z.string().optional(),
    true: z.string().optional(),
    false: z.string().optional(),
  });

export const FlowNodeSchema = z.looseObject({
  id: z.string().min(1),
  type: NodeTypeSchema,
  label: z.string(),
  iconId: z.string().min(1).optional(),
  x: z.number(),
  y: z.number(),
  config: FlowNodeConfigSchema,
  connections: FlowNodeConnectionsSchema,
});

export const FlowEdgeSchema = z.looseObject({
  from: z.string().min(1),
  to: z.string().min(1),
  label: z.string().optional(),
});

export const CampaignFlowSchema = z.looseObject({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  channel: CampaignFlowChannelSchema,
  nodes: z.array(FlowNodeSchema),
  edges: z.array(FlowEdgeSchema),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});



