import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

export async function getWorkspace(
  workspaceId: string,
  userId: string,
) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data: member,
    error: memberError,
  } = await supabase
    .from("workspace_members")
    .select(`
      workspace_id,
      role
    `)
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .single();

  if (memberError || !member) {
    throw new Error(
      "WORKSPACE_ACCESS_DENIED",
    );
  }

  const {
    data,
    error,
  } = await supabase
    .from("workspaces")
    .select(`
      id,
      name,
      slug,
      owner_id,
      created_at,
      updated_at,
      plan
    `)
    .eq(
      "id",
      workspaceId,
    )
    .single();

  if (error) {
    throw error;
  }

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    ownerId: data.owner_id,
    plan: data.plan,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}
