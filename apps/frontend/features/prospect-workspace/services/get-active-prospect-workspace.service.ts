import {
  getActiveProspectWorkspace,
} from "@/core/repositories/prospect-workspaces.repository";

import {
  mapProspectWorkspace,
} from "../mappers/prospect-workspace.mapper";

export async function getActiveProspectWorkspaceService(
  workspaceId: string,
  userId: string,
) {
  const data =
    await getActiveProspectWorkspace(
      workspaceId,
      userId,
    );

  if (!data) {
    return null;
  }

  return mapProspectWorkspace(data);
}
