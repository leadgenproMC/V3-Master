import {
  createProspectWorkspaceApplication,
} from "@/features/prospect-workspace/application/create-prospect-workspace.application";

export async function createProspectWorkspaceService(
  workspaceId: string,
  leadId: string,
  userId: string
) {
  return createProspectWorkspaceApplication({
    workspaceId,
    leadId,
    userId,
  });
}
