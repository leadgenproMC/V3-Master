import "server-only";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";


export async function getWorkspaceFeatureFlags(
  workspaceId: string
) {


  const supabase =
    await createSupabaseServerClient();



  const {
    data,
    error,
  } =
    await supabase
      .from("workspace_feature_flags")
      .select(
        "feature_key, enabled"
      )
      .eq(
        "workspace_id",
        workspaceId
      );



  if(error){
    throw new Error(
      error.message
    );
  }



  return data ?? [];

}

