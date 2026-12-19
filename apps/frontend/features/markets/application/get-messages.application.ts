import { getConversationMessages } from "../repositories/conversation.repository";

export async function getMessagesApplication(
  conversationId: string,
  userId: string,
  workspaceId: string,
) {
  return getConversationMessages(conversationId, userId, workspaceId);
}
