import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";


type AuditInput = {

  workspaceId: string;

  userId: string;

  action: string;

  feature?: string;

  resourceType?: string;

  resourceId?: string;

  metadata?: Record<string, unknown>;

  ip?: string;

  userAgent?: string;

};



export async function writeAuditLog(
  input: AuditInput
) {

  const supabase =
    await createSupabaseServerClient();



  const {
    error,
  } =
    await supabase
      .from("audit_logs")
      .insert({

        workspace_id:
          input.workspaceId,

        user_id:
          input.userId,

        action:
          input.action,

        feature:
          input.feature,

        resource_type:
          input.resourceType,

        resource_id:
          input.resourceId,

        metadata:
          input.metadata ?? {},

        ip:
          input.ip,

        user_agent:
          input.userAgent,

      });



  if(error){

    console.error(
      "AUDIT_LOG_ERROR",
      error
    );

  }

}