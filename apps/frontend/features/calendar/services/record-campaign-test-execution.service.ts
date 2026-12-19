import { recordCampaignTestExecution } from "../repositories/calendar-entries.repository";

export async function recordCampaignTestExecutionService(input: {
  workspaceId: string;
  userId: string;
  campaignId: string;
}): Promise<void> {
  await recordCampaignTestExecution(
    input.workspaceId,
    input.userId,
    input.campaignId,
  );
}
