import {
  createProspectWorkspace,
} from "@/core/repositories/prospect-workspaces.repository";

import {
  getLeadApplication,
} from "@/features/lead-finder/application/get-lead.application";


export async function createProspectWorkspaceService(
  workspaceId:string,
  leadId:string,
  userId:string
){

  const lead = await getLeadApplication({
    workspaceId,
    leadId,
    userId,
  });

  if (!lead) {
    throw new Error("LEAD_NOT_FOUND");
  }

  return createProspectWorkspace(
    workspaceId,
    leadId,
    userId
  );

}
