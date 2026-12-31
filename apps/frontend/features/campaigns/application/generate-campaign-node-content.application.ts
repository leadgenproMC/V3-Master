import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";
import type { GeneratedContent } from "@/core/ai-engine/contracts/content-generation.contract";
import { GeneratedContentSchema } from "@/core/ai-engine/contracts/content-generation.contract";
import type {
  ProspectAnalysisResult,
  ProspectEvidence,
} from "@/core/ai-engine/contracts/prospect-analysis.contract";
import { prospectAnalysisResultSchema } from "@/core/ai-engine/contracts/prospect-analysis.contract";
import {
  AIContextService,
  type RecoverAIContextInput,
  type RecoveredAIContext,
} from "@/core/ai-engine/persistence/service";
import { getActiveProspectWorkspaceApplication } from "@/features/prospect-workspace/application/get-active-prospect-workspace.application";
import type { CampaignFlow } from "../types/campaign-flow.types";

interface GenerateCampaignNodeContentInput {
  workspaceId: string;
  userId: string;
  flow: CampaignFlow;
  nodeId: string;
  instruction?: string;
  language?: string;
}

export async function generateCampaignNodeContentApplication({
  workspaceId,
  userId,
  flow,
  nodeId,
  instruction,
  language,
}: GenerateCampaignNodeContentInput): Promise<GeneratedContent> {
  const node = flow.nodes.find((item) => item.id === nodeId);

  if (
    !node ||
    (node.type !== "email" && node.type !== "whatsapp" && node.type !== "social")
  ) {
    throw new Error("CONTENT_NODE_REQUIRED");
  }

  const question = instruction?.trim() ||
    "Propón una versión más clara, pertinente y personalizada para este paso de la campaña.";
  const activeProspect =
    await getActiveProspectWorkspaceApplication({ workspaceId, userId });
  const tenantInfo = await getWorkspaceTenantInfo(workspaceId);
  const prospect = activeProspect?.prospect;
  const prospectEvidence: ProspectEvidence[] = [];

  if (prospect?.companyName) {
    prospectEvidence.push({
      id: "company_name",
      type: "fact",
      source: "prospect_workspace",
      value: prospect.companyName,
      evidence_key: "company_name",
    });
  }

  if (prospect?.niche) {
    prospectEvidence.push({
      id: "niche",
      type: "fact",
      source: "prospect_workspace",
      value: prospect.niche,
      evidence_key: "niche",
    });
  }

  if (prospect?.location) {
    prospectEvidence.push({
      id: "location",
      type: "fact",
      source: "prospect_workspace",
      value: prospect.location,
      evidence_key: "location",
    });
  }

  if (prospect?.qualification) {
    prospectEvidence.push({
      id: "qualification",
      type: "fact",
      source: "prospect_workspace",
      value: prospect.qualification,
      evidence_key: "qualification",
    });
  }

  let prospectAnalysis: ProspectAnalysisResult | null = null;
  if (prospect && prospectEvidence.length > 0) {
    const prospectAnalysisResponse = await analyzeWithAIEngineServer<ProspectAnalysisResult>({
        workspace_id: workspaceId,
        tenant_type: tenantInfo.tenantType,
        owner_type: tenantInfo.ownerType,
        owner_id: tenantInfo.ownerId,
        capability: "prospect_analysis",
        question:
          "Analiza esta evidencia del prospecto para identificar enfoques de comunicación relevantes. No infieras comportamiento que no aparezca en la evidencia.",
        context: {
          prospect_id: prospect.id,
          evidence: prospectEvidence,
        },
        language,
      })
    prospectAnalysis = prospectAnalysisResultSchema.parse(prospectAnalysisResponse.result);
  }

  const previousContextInput: RecoverAIContextInput = {
    workspaceId,
    userId,
    domain: "campaigns",
    capability: "content_generation",
    campaignId: flow.id,
    limit: 1,
  };

  let previousContext: RecoveredAIContext = { records: [], total: 0 };

  try {
    const recovered = await AIContextService.recoverContext(
      previousContextInput,
    );
    previousContext = recovered;
  } catch (recoverError) {
    previousContext = { records: [], total: 0 };
    console.error(
      "AI_CONTEXT_RECOVERY_FAILED",
      recoverError instanceof Error ? recoverError.message : String(recoverError)
    );
  }

  const contentResponse = await analyzeWithAIEngineServer<GeneratedContent>({
    workspace_id: workspaceId,
    tenant_type: tenantInfo.tenantType,
    owner_type: tenantInfo.ownerType,
    owner_id: tenantInfo.ownerId,
    capability: "content_generation",
    question,
    context: {
      channel: node.type,
      campaign: {
        name: flow.name,
        description: flow.description,
        channel: flow.channel,
      },
      sequence: flow.nodes
        .filter((item) =>
          item.type === "email" ||
          item.type === "whatsapp" ||
          item.type === "social"
        )
        .map((item) => ({
          type: item.type,
          label: item.label,
          config: item.config,
        })),
      selected_node: {
        id: node.id,
        type: node.type,
        label: node.label,
        config: node.config,
      },
      prospect_profile: prospect
        ? {
            company_name: prospect.companyName,
            niche: prospect.niche,
            location: prospect.location,
            qualification: prospect.qualification,
          }
        : null,
      prospect_analysis: prospectAnalysis ?? null,
      previous_ai_context:
        previousContext.records.length > 0
          ? previousContext.records[0].result
          : null,
    },
    language,
  });

  return GeneratedContentSchema.parse(contentResponse.result);
}