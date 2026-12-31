import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";
import { getUser } from "@/core/auth/server/get-user";
import type {
  ProspectAnalysisResult,
  ProspectEvidence,
} from "@/core/ai-engine/contracts/prospect-analysis.contract";

import { prospectAnalysisResultSchema } from "../contracts/strategy-ai.schema";
import { getLeadApplication } from "@/features/lead-finder/application/get-lead.application";

export const PROSPECT_ANALYSIS_QUESTION =
  "¿Qué sabemos con evidencia sobre este prospecto y qué elementos de su contexto comercial son relevantes para definir una estrategia de contacto?";

export interface RunProspectAnalysisInput {
  workspaceId: string;
  prospectId: string;
  evidence: ProspectEvidence[];
}

/**
 * Runs the existing Prospect Analysis capability server-side to obtain
 * canonical claims and findings for the strategy context.
 */
export async function runProspectAnalysis(
  input: RunProspectAnalysisInput
): Promise<ProspectAnalysisResult> {
  const user = await getUser();
  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }

  // Validar que el prospecto existe y pertenece al workspace antes de ejecutar.
  const lead = await getLeadApplication({
    workspaceId: input.workspaceId,
    leadId: input.prospectId,
    userId: user.id,
  });

  if (!lead) {
    throw new Error("LEAD_NOT_FOUND");
  }

  const tenantInfo = await getWorkspaceTenantInfo(input.workspaceId);

  const response =
    await analyzeWithAIEngineServer<ProspectAnalysisResult>({
      workspace_id: input.workspaceId,
      tenant_type: tenantInfo.tenantType,
      owner_type: tenantInfo.ownerType,
      owner_id: tenantInfo.ownerId,
      capability: "prospect_analysis",
      question: PROSPECT_ANALYSIS_QUESTION,
      context: {
        prospect_id: input.prospectId,
        evidence: input.evidence,
      },
    });

  return prospectAnalysisResultSchema.parse(response.result);
}
