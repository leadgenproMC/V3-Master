import {
  getProspectWorkspace,
} from "@/core/repositories/prospect-workspaces.repository";

import {
  mapProspectWorkspace,
} from "../mappers/prospect-workspace.mapper";


export async function getProspectWorkspaceService(
  workspaceId: string,
  prospectWorkspaceId: string,
  userId: string,
) {

  const data =
    await getProspectWorkspace(
      workspaceId,
      prospectWorkspaceId,
      userId,
    );

  return mapProspectWorkspace(data);
}

