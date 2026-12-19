import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { createReportRepository } from "../repositories/report.repository";
import type { CreateReportInput } from "../contracts/report.schema";

export async function createReportApplication(input: {
  workspaceId: string;
  userId: string;
  request: CreateReportInput;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return createReportRepository(
    {
      ...input.request,
      workspace_id: input.workspaceId,
      user_id: input.userId,
    },
    input.userId
  );
}
