import type { SupabaseClient } from "@supabase/supabase-js";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface WorkspaceContext {
  workspaceId: string;
  role: string;
}

async function defaultSupabaseClient(): Promise<SupabaseClient> {
  return createSupabaseServerClient();
}

export async function getWorkspaceContext(
  userId: string,
  workspaceId?: string,
  supabase?: SupabaseClient,
): Promise<WorkspaceContext> {
  if (!userId || !userId.trim()) {
    throw new Error("USER_ID_REQUIRED");
  }

  const client = supabase ?? (await defaultSupabaseClient());

  let query = client
    .from("workspace_members")
    .select(`
      workspace_id,
      role
    `)
    .eq("user_id", userId);

  if (workspaceId) {
    query = query.eq("workspace_id", workspaceId);
  }

  const { data, error } = await query.limit(2);

  if (error || !data || data.length === 0) {
    throw new Error("WORKSPACE_NOT_FOUND");
  }

  if (data.length > 1) {
    throw new Error("WORKSPACE_AMBIGUOUS");
  }

  const member = data[0];
  if (!member) {
    throw new Error("WORKSPACE_NOT_FOUND");
  }

  return {
    workspaceId: member.workspace_id,
    role: member.role,
  };
}
