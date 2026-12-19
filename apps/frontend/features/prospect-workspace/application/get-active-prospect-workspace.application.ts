import {
  getActiveProspectWorkspaceService,
} from "../services/get-active-prospect-workspace.service";

interface Input {
  workspaceId: string;
  userId: string;
}

export async function getActiveProspectWorkspaceApplication({
  workspaceId,
  userId,
}: Input) {
  return getActiveProspectWorkspaceService(
    workspaceId,
    userId,
  );
}
