import {
  getWorkspace,
} from "@/core/repositories/workspaces.repository";

import {
  getWorkspaceBilling,
} from "@/core/repositories/billing.repository";


export async function getWorkspaceService(
  workspaceId: string,
  userId: string,
) {

  const workspace = await getWorkspace(
    workspaceId,
    userId,
  );

  const billing = await getWorkspaceBilling(
    workspaceId,
    userId,
  );

  return {
    ...workspace,
    subscriptionStatus: billing?.subscription_status ?? "",
  };
}
