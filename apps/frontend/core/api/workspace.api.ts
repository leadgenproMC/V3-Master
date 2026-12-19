import { getUser } from "@/core/auth/server/get-user";
import {
  WorkspaceResolverService,
} from "@/core/workspace/services/workspace-resolver.service";


export async function getUserWorkspacesSafe() {


  const user =
    await getUser();


  if (!user) {
    throw new Error(
      "USER_NOT_AUTHENTICATED"
    );
  }


  const workspace =
    await WorkspaceResolverService.resolve(
      user.id
    );


  return [
    workspace,
  ];

}
