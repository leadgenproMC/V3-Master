import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";
import type { AnalyzeResponse } from "@/core/ai-engine/contracts/analyze.contract";
import type { CommercialAnalysisResult } from "@/core/ai-engine/contracts/commercial-analysis.contract";
import { CommercialAnalysisResultSchema } from "@/core/ai-engine/contracts/commercial-analysis.contract";
import { getLeadApplication } from "../application/get-lead.application";
import type {
  AnalyzeLeadInput,
  AnalyzeLeadResult,
} from "../dto/analyze-lead.dto";

const ANALYSIS_QUESTION =
  "¿Por qué debería seguir prestando atención a este lead y cuál debería ser el siguiente paso comercial?";

export async function analyzeLead(
  input: AnalyzeLeadInput
): Promise<AnalyzeLeadResult> {
  const lead = await getLeadApplication({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    userId: input.userId,
  });

  if (!lead) {
    throw new Error("LEAD_NOT_FOUND");
  }

  const tenantInfo = await getWorkspaceTenantInfo(input.workspaceId);

  const response: AnalyzeResponse<CommercialAnalysisResult> =
    await analyzeWithAIEngineServer<CommercialAnalysisResult>({
      workspace_id: input.workspaceId,
      tenant_type: tenantInfo.tenantType,
      owner_type: tenantInfo.ownerType,
      owner_id: tenantInfo.ownerId,
      capability: "commercial_analysis",
      question: ANALYSIS_QUESTION,
      context: {
        company: lead.companyName,
        location: lead.location,
        website: lead.website,
        email: lead.email,
        phone: lead.phone,
        status: lead.status,
        qualification: lead.qualification,
      },
      language: input.language,
    });

  const validatedResult = CommercialAnalysisResultSchema.parse(response.result);

  return {
    priority: validatedResult.intelligence.priority,
    facts: validatedResult.intelligence.facts,
    signals: validatedResult.intelligence.signals,
    missingData: validatedResult.intelligence.missing_data,
    recommendedAction: validatedResult.intelligence.recommended_action,
    nextStep: validatedResult.intelligence.next_step,
    summary: validatedResult.generation.summary,
  };
}
