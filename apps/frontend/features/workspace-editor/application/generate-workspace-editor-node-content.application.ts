import {
  generateCampaignNodeContentApplication,
} from "@/features/campaigns/application/generate-campaign-node-content.application";
import type { GeneratedContent } from "@/core/ai-engine/contracts/content-generation.contract";
import type { CampaignFlow } from "@/features/campaigns/types/campaign-flow.types";

interface GenerateWorkspaceEditorNodeContentInput {
  workspaceId: string;
  userId: string;
  flow: CampaignFlow;
  nodeId: string;
  instruction?: string;
  language?: string;
}

export async function generateWorkspaceEditorNodeContentApplication(
  input: GenerateWorkspaceEditorNodeContentInput
): Promise<GeneratedContent> {
  return generateCampaignNodeContentApplication({
    workspaceId: input.workspaceId,
    userId: input.userId,
    flow: input.flow,
    nodeId: input.nodeId,
    instruction: input.instruction,
    language: input.language,
  });
}
