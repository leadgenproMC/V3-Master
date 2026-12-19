import type { CampaignDraftContext } from "../contracts/campaign-draft-context.contract";
import {
  resolveCampaignDraftContextService,
  type ResolvedCampaignDraftContext,
} from "../services/resolve-campaign-draft-context.service";

export interface ResolveCampaignDraftContextApplicationInput {
  authenticatedWorkspaceId: string;
  userId: string;
  draftContext: CampaignDraftContext;
}

export async function resolveCampaignDraftContextApplication(
  input: ResolveCampaignDraftContextApplicationInput
): Promise<ResolvedCampaignDraftContext> {
  return resolveCampaignDraftContextService(input);
}