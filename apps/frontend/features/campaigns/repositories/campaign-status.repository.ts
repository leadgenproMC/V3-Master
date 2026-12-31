import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getWorkspaceCampaignStatuses(
  workspaceId: string,
  userId: string,
): Promise<Array<string | null>> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  console.info("[CAMPAIGN_STATUS_DIAGNOSTIC] Session", {
    hasUser: Boolean(user),
    userMatchesRequestedUser: user?.id === userId,
    authError: authError
      ? {
          name: authError.name,
          message: authError.message,
        }
      : null,
  });

  if (authError || !user || user.id !== userId) {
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

  console.info("[CAMPAIGN_STATUS_DIAGNOSTIC] Membership", {
    memberFound: Boolean(member),
    error: memberError
      ? {
          code: memberError.code,
          message: memberError.message,
          details: memberError.details,
          hint: memberError.hint,
        }
      : null,
  });

  if (memberError || !member) {
    throw new Error("WORKSPACE_ACCESS_DENIED");
  }

  const {
    data: workspace,
    error: workspaceError,
  } = await supabase
    .from("workspaces")
    .select("organization_id")
    .eq("id", workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new Error("WORKSPACE_NOT_FOUND");
  }

  if (!workspace.organization_id) {
    throw new Error("WORKSPACE_WITHOUT_ORGANIZATION");
  }

  const {
    data: orgMember,
    error: orgMemberError,
  } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", userId)
    .eq("organization_id", workspace.organization_id)
    .single();

  if (orgMemberError || !orgMember) {
    throw new Error("ORGANIZATION_ACCESS_DENIED");
  }

  const { data, error } = await supabase
    .from("campaigns")
    .select("status")
    .eq("workspace_id", workspaceId);

  if (error) {
    throw error;
  }

  return (data ?? []).map(
    (campaign: { status: string | null }) => campaign.status
  );
}