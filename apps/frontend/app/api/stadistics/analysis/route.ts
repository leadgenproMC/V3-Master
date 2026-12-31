import { getServerContext } from "@/core/context/server-context";
import { getStadisticsAnalysisApplication } from "@/features/stadistics/application/get-stadistics-analysis.application";
import {
  createStadisticsApplication,
  InvalidReportingPeriodError,
} from "@/features/stadistics/application/stadistics.application";
import { stadisticsRepository } from "@/features/stadistics/repositories/stadistics.repository";
import type { ReportingPeriod } from "@/features/stadistics/types/stadistics-overview.types";

const application = createStadisticsApplication(stadisticsRepository);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const { workspaceId, userId } = await getServerContext();
    const payload: unknown = await request.json().catch(() => ({}));
    const body = isRecord(payload) ? payload : {};
    const question =
      typeof body.question === "string" ? body.question.slice(0, 500) : undefined;

    const language =
      typeof body.language === "string" && body.language.trim()
        ? body.language.trim()
        : "es";

    const from = typeof body.from === "string" ? body.from : null;
    const to = typeof body.to === "string" ? body.to : null;

    if (from === null || to === null) {
      return Response.json(
        { ok: false, error: "INVALID_REPORTING_PERIOD" },
        { status: 400 }
      );
    }

    const period: ReportingPeriod = { from, to };
    const readModel = await application.getOverview(workspaceId, userId, period);
    const analysis = await getStadisticsAnalysisApplication({
      workspaceId,
      readModel,
      question,
      language,
    });

    return Response.json({ ok: true, analysis });
  } catch (error) {
    if (error instanceof InvalidReportingPeriodError) {
      return Response.json(
        { ok: false, error: "INVALID_REPORTING_PERIOD" },
        { status: 400 }
      );
    }

    console.error("STADISTICS_ANALYSIS_FAILED", error);

    return Response.json(
      { ok: false, error: "STADISTICS_ANALYSIS_FAILED" },
      { status: 500 }
    );
  }
}
