import { assertMarketResearchAccessApplication } from "./market-research-access.application";
import { deleteReportRepository } from "../repositories/report.repository";

export async function deleteReportApplication(input: {
  workspaceId: string;
  userId: string;
  reportId: string;
}) {
  await assertMarketResearchAccessApplication(input.workspaceId);

  return deleteReportRepository(
    input.reportId,
    input.workspaceId,
    input.userId
  );
}
