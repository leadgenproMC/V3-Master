import "server-only";

import type { MarketingChannel } from "@/features/strategy-ai/contracts/strategy-ai.contract";
import { getStrategyResultApplication } from "@/features/strategy-ai/application/get-strategy-result.application";
import { getProspectWorkspaceApplication } from "@/features/prospect-workspace/application/get-prospect-workspace.application";

import type { CampaignDraftContext } from "../contracts/campaign-draft-context.contract";

export interface ResolvedCampaignDraftContext {
  workspaceId: string;
  prospectWorkspaceId: string;
  leadId: string;
  strategyResultId: string;
  strategyOptionId: string;
  channel: MarketingChannel;
}

export interface ResolveCampaignDraftContextInput {
  authenticatedWorkspaceId: string;
  userId: string;
  draftContext: CampaignDraftContext;
}

export async function resolveCampaignDraftContextService({
  authenticatedWorkspaceId,
  userId,
  draftContext,
}: ResolveCampaignDraftContextInput): Promise<ResolvedCampaignDraftContext> {
  const [prospectWorkspace, strategyResultView] = await Promise.all([
    getProspectWorkspaceApplication({
      workspaceId: authenticatedWorkspaceId,
      prospectWorkspaceId: draftContext.sourceProspectWorkspaceId,
      userId,
    }),
    getStrategyResultApplication({
      workspaceId: authenticatedWorkspaceId,
      userId,
      strategyResultId: draftContext.strategyResultId,
    }),
  ]);

  if (!strategyResultView) {
    throw new Error("CAMPAIGN_DRAFT_STRATEGY_RESULT_NOT_FOUND");
  }

  const { strategyResult, selection } = strategyResultView;

  if (
    strategyResult.prospectWorkspaceId !==
      draftContext.sourceProspectWorkspaceId ||
    strategyResult.leadId !== prospectWorkspace.prospectId
  ) {
    throw new Error("CAMPAIGN_DRAFT_STRATEGY_CONTEXT_MISMATCH");
  }

  const selectedOption = strategyResult.options.find(
    (option) => option.id === draftContext.selectedStrategyOptionId
  );

  if (!selectedOption) {
    throw new Error("CAMPAIGN_DRAFT_STRATEGY_OPTION_NOT_FOUND");
  }

  if (
    !selection ||
    selection.strategyResultId !== strategyResult.id ||
    selection.strategyOptionId !== draftContext.selectedStrategyOptionId
  ) {
    throw new Error("CAMPAIGN_DRAFT_STRATEGY_OPTION_NOT_SELECTED");
  }

  return {
    workspaceId: authenticatedWorkspaceId,
    prospectWorkspaceId: prospectWorkspace.id,
    leadId: prospectWorkspace.prospectId,
    strategyResultId: strategyResult.id,
    strategyOptionId: selectedOption.id,
    channel: selectedOption.channel,
  };
}