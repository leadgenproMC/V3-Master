import { z } from "zod";

export const conversationRoleSchema = z.enum(["user", "assistant"]);

export type ConversationRole = z.infer<typeof conversationRoleSchema>;

export const marketConversationSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().trim().min(1).max(300),
  status: z.enum(["active", "archived"]),
  created_at: z.string(),
  updated_at: z.string(),
});

export type MarketConversation = z.infer<typeof marketConversationSchema>;

export const marketConversationMessageSchema = z.object({
  id: z.string().uuid(),
  conversation_id: z.string().uuid(),
  role: conversationRoleSchema,
  content: z.string().trim().min(1),
  sources: z.array(z.unknown()).default([]),
  created_at: z.string(),
});

export type MarketConversationMessage = z.infer<
  typeof marketConversationMessageSchema
>;

export const createConversationInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().trim().min(1).max(300).default("Conversación de mercado"),
});

export type CreateConversationInput = z.infer<
  typeof createConversationInputSchema
>;

export const createMessageInputSchema = z.object({
  conversation_id: z.string().uuid(),
  user_id: z.string().uuid(),
  role: conversationRoleSchema,
  content: z.string().trim().min(1),
  sources: z.array(z.unknown()).default([]),
});

export type CreateMessageInput = z.infer<typeof createMessageInputSchema>;

export const conversationListSchema = z.array(marketConversationSchema);
export type ConversationList = z.infer<typeof conversationListSchema>;

export const messageListSchema = z.array(marketConversationMessageSchema);
export type MessageList = z.infer<typeof messageListSchema>;

export const conversationAskInputSchema = z.object({
  workspace_id: z.string().uuid(),
  user_id: z.string().uuid(),
  conversation_id: z.string().uuid().optional(),
  question: z.string().trim().min(1).max(4000),
  context_research_ids: z.array(z.string().uuid()).default([]),
});

export type ConversationAskInput = z.infer<typeof conversationAskInputSchema>;
