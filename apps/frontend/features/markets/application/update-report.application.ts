import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { updateReportRepository } from "../repositories/report.repository";
import type { UpdateReportInput } from "../contracts/report.schema";

export async function updateReportApplication(input: {
  workspaceId: string;
  userId: string;
  request: UpdateReportInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return updateReportRepository({
    ...input.request,
    workspace_id: input.workspaceId,
    user_id: input.userId,
  });
}
