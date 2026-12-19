import { getRecentGeneratedLeads } from "../repositories/generated-leads.repository";

export async function getGeneratedLeads(
  workspaceId: string,
  userId: string,
) {
  return getRecentGeneratedLeads(workspaceId, userId);
}
