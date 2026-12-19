import {
  getWorkspaceLeadMetrics,
} from "../repositories/leads.repository";


import type {
  LeadMetrics,
} from "../types/lead-metrics.types";


export async function getLeadMetrics(
  workspaceId: string,
  userId: string,
): Promise<LeadMetrics> {

  return getWorkspaceLeadMetrics(
    workspaceId,
    userId,
  );

}
