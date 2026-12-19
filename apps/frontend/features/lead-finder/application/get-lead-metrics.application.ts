import { getLeadMetrics } from "../services/lead-metrics.service";

export async function getLeadMetricsApplication(
  workspaceId: string,
  userId: string,
) {
  return getLeadMetrics(workspaceId, userId);
}