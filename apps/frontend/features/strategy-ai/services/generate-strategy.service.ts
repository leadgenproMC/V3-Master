import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";

import type {
  EngineStrategyOutput,
  StrategyEngineContext,
} from "../contracts/strategy-ai.contract";
import { engineStrategyResultSchema } from "../contracts/strategy-ai.schema";

export const STRATEGY_QUESTION =
  "Propón opciones estratégicas de contacto para este prospecto usando únicamente las claims y el razonamiento autorizados.";

export interface GenerateStrategyInput {
  workspaceId: string;
  context: StrategyEngineContext;
}

/**
 * Reuses the existing Strategy AI engine capability. No other AI engine is
 * created here: this only forwards the server-built context.
 */
export async function generateStrategy(
  input: GenerateStrategyInput
): Promise<EngineStrategyOutput> {
  const tenantInfo = await getWorkspaceTenantInfo(input.workspaceId);

  const response =
    await analyzeWithAIEngineServer<EngineStrategyOutput>({
      workspace_id: input.workspaceId,
      tenant_type: tenantInfo.tenantType,
      owner_type: tenantInfo.ownerType,
      owner_id: tenantInfo.ownerId,
      capability: "strategy",
      question: STRATEGY_QUESTION,
      context: input.context,
    });

  return engineStrategyResultSchema.parse(response.result);
}
