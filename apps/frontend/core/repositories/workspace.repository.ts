import {
  createSupabaseServerClient,
  type ServerSupabaseClient,
} from "@/lib/supabase/server";

export async function getWorkspaceById(
  workspaceId: string,
  supabase?: ServerSupabaseClient
) {
  const sb = supabase ?? (await createSupabaseServerClient());

  const {
    data,
    error,
  } = await sb
    .from("workspaces")
    .select("*")
    .eq(
      "id",
      workspaceId
    )
    .single();

  if (error) {
    throw error;
  }


  return data;
}
