import {
  getProspectWorkspaces,
} from "@/core/repositories/prospect-workspaces.repository";

import {
  mapProspectWorkspaces,
} from "../mappers/prospect-workspace.mapper";

export async function getProspectWorkspacesService(
  workspaceId: string,
  userId: string,
) {
  const data =
    await getProspectWorkspaces(
      workspaceId,
      userId,
    );

  return mapProspectWorkspaces(data);
}
