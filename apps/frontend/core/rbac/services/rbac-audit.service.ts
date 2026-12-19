import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";


type RBACEventType =
  | "FEATURE_ALLOWED"
  | "FEATURE_DENIED"
  | "PERMISSION_RESOLVED";



export async function logRBACEvent(
  params:{
    workspaceId:string;

    userId:string;

    feature:string;

    type:RBACEventType;

    metadata?:Record<string,unknown>;
  }
){

  const supabase =
    await createSupabaseServerClient();



  const {
    error,
  } =
    await supabase
      .from("rbac_audit_logs")
      .insert({

        workspace_id:
          params.workspaceId,

        user_id:
          params.userId,

        feature:
          params.feature,

        event_type:
          params.type,

        metadata:
          params.metadata ?? {},

        created_at:
          new Date().toISOString(),

      });



  if(error){

    console.error(
      "RBAC_AUDIT_ERROR",
      error
    );

  }

}