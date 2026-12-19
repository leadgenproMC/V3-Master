import { getGeneratedLeads } from "../services/get-generated-leads.service";

interface GetGeneratedLeadsApplicationInput {
  workspaceId: string;
  userId: string;
}

export async function getGeneratedLeadsApplication({
  workspaceId,
  userId,
}: GetGeneratedLeadsApplicationInput) {
  return getGeneratedLeads(workspaceId, userId);
}
