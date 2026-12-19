import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  createSupabaseServerClient,
  type ServerSupabaseClient,
} from "@/lib/supabase/server";

export async function getUserById(
  targetUserId: string,
  actingUserId: string,
  supabase?: ServerSupabaseClient
) {
  const sb = supabase ?? (await createSupabaseServerClient());
  // Validate authorization: acting user can only view their own profile
  // unless they are an admin/owner of the same workspace as the target user
  if (actingUserId !== targetUserId) {
    const { data: actingMember } = await sb
      .from("workspace_members")
      .select("workspace_id, role")
      .eq("user_id", actingUserId)
      .eq("role", "owner")
      .single();

    if (!actingMember) {
      throw new Error("UNAUTHORIZED_USER_ACCESS");
    }

    const { data: targetMember } = await sb
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", targetUserId)
      .eq("workspace_id", actingMember.workspace_id)
      .single();

    if (!targetMember) {
      throw new Error("UNAUTHORIZED_USER_ACCESS");
    }
  }

  // Use admin client only for auth.admin.getUserById (requires service_role)
  const admin = createSupabaseAdmin();
  const { data, error } = await admin.auth.admin.getUserById(targetUserId);

  if (error) {
    throw error;
  }

  return data.user;
}
