import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  Competitor,
  CreateCompetitorInput,
  UpdateCompetitorInput,
} from "../contracts/competitor.schema";

export async function createCompetitorRepository(
  input: CreateCompetitorInput,
): Promise<Competitor> {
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
    .from("competitors")
    .insert(input)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "COMPETITOR_CREATE_FAILED");
  }

  return data as Competitor;
}

export async function getCompetitorsRepository(
  workspaceId: string,
  userId: string,
): Promise<Competitor[]> {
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
    .from("competitors")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message ?? "COMPETITORS_FETCH_FAILED");
  }

  return (data ?? []) as Competitor[];
}

export async function getCompetitorByIdRepository(
  id: string,
  workspaceId: string,
  userId: string,
): Promise<Competitor | null> {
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
    .from("competitors")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message ?? "COMPETITOR_FETCH_FAILED");
  }

  return (data ?? null) as Competitor | null;
}

export async function updateCompetitorRepository(
  input: UpdateCompetitorInput,
): Promise<Competitor> {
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

  const { id, workspace_id, user_id, ...fields } = input;

  const { data, error } = await supabase
    .from("competitors")
    .update(fields)
    .eq("id", id)
    .eq("workspace_id", workspace_id)
    .eq("user_id", user_id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data as Competitor;
}

export async function deleteCompetitorRepository(
  id: string,
  workspaceId: string,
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
    .from("competitors")
    .delete()
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data === true;
}
