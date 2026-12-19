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