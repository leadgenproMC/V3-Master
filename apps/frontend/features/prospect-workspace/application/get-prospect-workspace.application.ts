import {
  getProspectWorkspaceService,
} from "../services/get-prospect-workspace.service";


interface Input {
  workspaceId: string;
  prospectWorkspaceId: string;
  userId: string;
}


export async function getProspectWorkspaceApplication({
  workspaceId,
  prospectWorkspaceId,
  userId,
}: Input) {

  return getProspectWorkspaceService(
    workspaceId,
    prospectWorkspaceId,
    userId,
  );
}
