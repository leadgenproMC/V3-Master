"use server";

import {
  analyzeWithAIEngineServer,
} from "@/core/ai-engine/server/ai-engine.server";

import type {
  AnalyzeResponse,
} from "@/core/ai-engine/contracts/analyze.contract";

import {
  getLeadApplication,
} from "@/features/lead-finder/application/get-lead.application";

import { getUser } from "@/core/auth/server/get-user";

import {
  buildProspectEvidence,
} from "@/core/ai-engine/services/build-prospect-evidence.service";

import {
  AIContextService,
  type RecoverAIContextInput,
  type RecoveredAIContext,
} from "@/core/ai-engine/persistence/service";

import type {
  DiscoveryAnalysisResult,
} from "@/core/ai-engine/contracts/discovery-analysis.contract";
import {
  validateDiscoveryAnalysisResult,
} from "@/core/ai-engine/contracts/discovery-analysis.contract";

import type {
  AnalyzeDiscoveryInput,
  AnalyzeDiscoveryResult,
} from "../dto/analyze-discovery.dto";

export async function analyzeDiscovery(
  input: AnalyzeDiscoveryInput
): Promise<AnalyzeDiscoveryResult> {
  const user = await getUser();
  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }
  const authenticatedUserId = user.id;

  const question = input.question.trim();

  if (!question) {
    throw new Error("INVALID_DISCOVERY_QUESTION");
  }

  const context: Record<string, unknown> = {};

  if (input.prospectId) {
    const lead = await getLeadApplication({
      workspaceId: input.workspaceId,
      leadId: input.prospectId,
      userId: authenticatedUserId,
    });

    if (!lead) {
      throw new Error("LEAD_NOT_FOUND");
    }

    const evidence = buildProspectEvidence(
      {
        companyName: lead.companyName ?? "",
        niche: lead.niche ?? "",
        location: lead.location ?? "",
        website: lead.website ?? null,
        email: lead.email ?? null,
        phone: lead.phone ?? null,
        qualification: lead.qualification ?? null,
      },
      "discovery_lead"
    );

    context.prospect_id = lead.id;
    context.evidence = evidence;
  }

  const previousContextInput: RecoverAIContextInput = {
    workspaceId: input.workspaceId,
    userId: authenticatedUserId,
    domain: "lead-generator",
    capability: "discovery_analysis",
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

  const response: AnalyzeResponse<DiscoveryAnalysisResult> =
    await analyzeWithAIEngineServer<DiscoveryAnalysisResult>({
      workspace_id: input.workspaceId,
      tenant_type: "b2b",
      owner_type: "organization",
      owner_id: input.workspaceId,
      capability: "discovery_analysis",
      question,
      context: {
        ...context,
        previous_ai_context:
          previousContext.records.length > 0
            ? previousContext.records[0].result
            : null,
      },
      language: input.language ?? "es",
      messages: input.messages ?? [],
    });

  return validateDiscoveryAnalysisResult(response.result);
}
