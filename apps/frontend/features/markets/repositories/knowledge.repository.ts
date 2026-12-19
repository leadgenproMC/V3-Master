import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  KnowledgeItem,
  CreateKnowledgeItemInput,
  UpdateKnowledgeItemInput,
  LibraryVisibility,
} from "../contracts/knowledge.schema";

export async function createKnowledgeItemRepository(
  input: CreateKnowledgeItemInput,
  userId: string,
): Promise<KnowledgeItem> {
  const supabase = await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", input.workspace_id)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("knowledge_library")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "LIBRARY_ITEM_CREATE_FAILED");
  }

  return data as KnowledgeItem;
}

export async function getKnowledgeItemsRepository({
  workspaceId,
  userId,
  visibility,
  search,
  tag,
}: {
  workspaceId: string;
  userId: string;
  visibility?: LibraryVisibility;
  search?: string;
  tag?: string;
}): Promise<KnowledgeItem[]> {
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

  let query = supabase
    .from("knowledge_library")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  query = query.or(
    `visibility.eq.private,user_id.eq.${userId},visibility.eq.workspace,workspace_id.eq.${workspaceId},visibility.eq.master,is_master.eq.true`
  );

  if (visibility) {
    query = query.eq("visibility", visibility);
  }

  if (search) {
    query = query.ilike("title", `%${search}%`);
  }

  if (tag) {
    query = query.contains("tags", [tag]);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message ?? "LIBRARY_ITEMS_FETCH_FAILED");
  }

  return (data ?? []) as KnowledgeItem[];
}

export async function getKnowledgeItemByIdRepository(
  id: string,
  userId: string,
  workspaceId: string,
): Promise<KnowledgeItem | null> {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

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
    .from("knowledge_library")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message ?? "LIBRARY_ITEM_FETCH_FAILED");
  }

  return (data ?? null) as KnowledgeItem | null;
}

export async function updateKnowledgeItemRepository(
  input: UpdateKnowledgeItemInput,
  userId: string,
): Promise<KnowledgeItem> {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .eq("workspace_id", input.workspace_id)
    .single();

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const {
    data,
    error,
  } = await supabase
    .from("knowledge_library")
    .update(input)
    .eq("id", input.id)
    .eq("workspace_id", input.workspace_id)
    .eq("user_id", input.user_id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as KnowledgeItem;
}

export async function deleteKnowledgeItemRepository(
  id: string,
  userId: string,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const {
    data: user,
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.user || user.user.id !== userId) {
    throw new Error("UNAUTHENTICATED");
  }

  const { data, error } = await supabase
    .from("knowledge_library")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data === true;
}
