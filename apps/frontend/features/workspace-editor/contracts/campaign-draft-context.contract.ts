import { z } from "zod";

export const campaignDraftContextSchema = z
  .object({
    sourceProspectWorkspaceId: z.string().uuid(),
    strategyResultId: z.string().uuid(),
    selectedStrategyOptionId: z.string().uuid(),
  })
  .strict();

export type CampaignDraftContext = z.infer<
  typeof campaignDraftContextSchema
>;