import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface WorkspaceOnboarding {
  workspace_id: string;
  step: string;
  completed: boolean;
}

export class WorkspaceOnboardingService {

  static async get(
    workspaceId: string,
    userId: string,
  ): Promise<WorkspaceOnboarding> {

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
      throw new Error(
        "WORKSPACE_ACCESS_DENIED",
      );
    }

    const workspaceIdFromDb = member.workspace_id;

    const supabase2 = await createSupabaseServerClient();

    const {
      data: workspaceData,
      error: workspaceError,
    } = await supabase2
      .from("workspaces")
      .select("name")
      .eq("id", workspaceId)
      .single();

    if (workspaceError || !workspaceData) {
      throw new Error(
        "WORKSPACE_NOT_FOUND",
      );
    }

    const supabase3 = await createSupabaseServerClient();

    const {
      data: credits,
      error: creditsError,
    } = await supabase3
      .from("workspace_credits")
      .select("balance")
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (creditsError) {
      throw new Error(
        "WORKSPACE_CREDITS_NOT_FOUND",
      );
    }

    const {
      data: onboardingData,
      error: onboardingError,
    } = await supabase3
      .from("workspace_onboarding")
      .select("step, completed")
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (onboardingError) {
      throw onboardingError;
    }

    return {
      workspace_id: workspaceId,
      step: onboardingData?.step ?? "created",
      completed: onboardingData?.completed ?? false,
    };
  }

  static async complete(
    workspaceId: string,
    userId: string,
  ): Promise<void> {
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
      .from("workspace_onboarding")
      .update({
        completed: true,
      })
      .eq("workspace_id", workspaceId);

    if (error) {
      throw error;
    }
  }
}
