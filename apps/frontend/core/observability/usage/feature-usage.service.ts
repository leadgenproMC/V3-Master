import {
 createSupabaseServerClient,
} from "@/lib/supabase/server";


export async function trackFeatureUsage(
  workspaceId: string,
  userId: string,
  featureKey: string
) {
  
  const supabase =
 await createSupabaseServerClient();
 
  const { error } = await supabase.from("feature_usage_logs").insert({
    workspace_id: workspaceId,
    user_id: userId,
    feature_key: featureKey,
    count: 1,
  });

  if (error) {
    console.error("Feature usage error:", error.message);
  }
}


