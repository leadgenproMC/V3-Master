import {
  getLeadById,
} from "../services/get-lead.service";

interface GetLeadApplicationInput {
  workspaceId: string;
  leadId: string;
  userId: string;
}

export async function getLeadApplication({
  workspaceId,
  leadId,
  userId,
}: GetLeadApplicationInput) {
  return getLeadById(
    workspaceId,
    leadId,
    userId,
  );
}
