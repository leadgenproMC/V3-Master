import {
  getProspectWorkspacesService,
} from "../services/get-prospect-workspaces.service";

interface Input {
  workspaceId: string;
  userId: string;
}

export async function getProspectWorkspacesApplication({
  workspaceId,
  userId,
}: Input) {
  return getProspectWorkspacesService(
    workspaceId,
    userId,
  );
}
