import {
  getServerContext,
} from "@/core/context/server-context";


export interface WorkspaceAccessContext {

  userId: string;

  workspaceId: string;

  role: string;

}



export async function requireWorkspaceAccess(
  workspaceId?: string,
): Promise<WorkspaceAccessContext> {


  const context =
    await getServerContext(workspaceId);



  if(
    !context.workspaceId
  ){

    throw new Error(
      "WORKSPACE_REQUIRED"
    );

  }



  if(
    !context.role
  ){

    throw new Error(
      "ROLE_REQUIRED"
    );

  }



  return {

    userId:
      context.userId,

    workspaceId:
      context.workspaceId,

    role:
      context.role,

  };

}
