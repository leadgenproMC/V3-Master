import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";

import type { StadisticsAnalysisResult } from "../types/stadistics-analysis.types";
import type { StadisticsReadModel } from "../types/stadistics-read-model.types";
import { StadisticsAnalysisResultSchema } from "@/core/ai-engine/contracts/stadistics-analysis.contract";

interface GetStadisticsAnalysisInput {
  workspaceId: string;
  readModel: StadisticsReadModel;
  question?: string;
  language?: string;
}

export async function getStadisticsAnalysisApplication({
  workspaceId,
  readModel,
  question,
  language,
}: GetStadisticsAnalysisInput): Promise<StadisticsAnalysisResult> {
  const tenantInfo = await getWorkspaceTenantInfo(workspaceId);

  const response = await analyzeWithAIEngineServer<StadisticsAnalysisResult>({
    workspace_id: workspaceId,
    tenant_type: tenantInfo.tenantType,
    owner_type: tenantInfo.ownerType,
    owner_id: tenantInfo.ownerId,
    capability: "stadistics_analysis",
    question:
      question?.trim() ||
      "Resume la actividad medida del periodo, describe las distribuciones actuales respaldadas por evidencia y explica las limitaciones de los datos sin inferir causalidad.",
    context: {
      period: {
        from: readModel.period.from,
        to: readModel.period.to,
        interval_semantics:
          "Las métricas temporales representan el intervalo seleccionado [from, to).",
      },
      temporal: {
        leadsCreated: readModel.temporal.leadsCreated,
        generationRuns: readModel.temporal.generationRuns,
        leadsGenerated: readModel.temporal.leadsGenerated,
        campaignsCreated: readModel.temporal.campaignsCreated,
      },
      snapshots: {
        leadsByStatus: readModel.snapshots.leadsByStatus,
        leadsByQualification: readModel.snapshots.leadsByQualification,
        campaignsByStatus: readModel.snapshots.campaignsByStatus,
        campaignsByChannel: readModel.snapshots.campaignsByChannel,
      },
      data_limitations: [
        "Las métricas temporales representan el intervalo seleccionado [from, to).",
        "Los snapshots representan el estado actual y NO son históricos del periodo seleccionado.",
        "No existe historial persistido de transiciones de estado.",
        "No existen aperturas persistidas.",
        "No existen clics persistidos.",
        "No existen respuestas persistidas.",
        "No existen eventos de ingresos persistidos.",
        "Los datos no establecen causalidad.",
        "No hay benchmarks externos disponibles.",
        "No se proporcionan metas de negocio a esta capacidad.",
      ],
    },
    language,
  });

  return StadisticsAnalysisResultSchema.parse(response.result);
}
