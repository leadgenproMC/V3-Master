import {
  getLeadById as getLeadByIdRepository,
} from "../repositories/leads.repository";

export async function getLeadById(
  workspaceId: string,
  leadId: string,
  userId: string,
) {
  return getLeadByIdRepository(
    workspaceId,
    leadId,
    userId,
  );
}
