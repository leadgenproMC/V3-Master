import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  MarketConversation,
  MarketConversationMessage,
  CreateConversationInput,
  CreateMessageInput,
} from "../contracts/conversation.schema";

export async function createConversationRepository(
  input: CreateConversationInput,
): Promise<MarketConversation> {
  const supabase = await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.user_id)
    .eq("workspace_id", input.workspace_id)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("market_conversations")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "CONVERSATION_CREATE_FAILED");
  }

  return data as MarketConversation;
}

export async function getConversationsRepository(
  workspaceId: string,
  userId: string,
): Promise<MarketConversation[]> {
  const supabase = await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("market_conversations")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(error.message ?? "CONVERSATIONS_FETCH_FAILED");
  }

  return (data ?? []) as MarketConversation[];
}

export async function getConversationByIdRepository(
  id: string,
  workspaceId: string,
  userId: string,
): Promise<MarketConversation | null> {
  const supabase = await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("market_conversations")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message ?? "CONVERSATION_FETCH_FAILED");
  }

  return (data ?? null) as MarketConversation | null;
}

export async function createMessageRepository(
  input: CreateMessageInput & { workspace_id: string },
): Promise<MarketConversationMessage> {
  const supabase = await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", input.user_id)
    .eq("workspace_id", input.workspace_id)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("market_conversation_messages")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "MESSAGE_CREATE_FAILED");
  }

  return data as MarketConversationMessage;
}

export async function getConversationMessages(
  conversationId: string,
  userId: string,
  workspaceId: string,
): Promise<MarketConversationMessage[]> {
  const supabase = await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("market_conversation_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message ?? "CONVERSATION_MESSAGES_FETCH_FAILED");
  }

  return (data ?? []) as MarketConversationMessage[];
}

export async function deleteConversationRepository(
  id: string,
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const {
    error,
  } = await supabase
    .from("market_conversations")
    .delete()
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }

  return true;
}
