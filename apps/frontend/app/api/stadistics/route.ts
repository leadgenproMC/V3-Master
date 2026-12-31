import { getServerContext } from "@/core/context/server-context";
import {
  createStadisticsApplication,
  InvalidReportingPeriodError,
} from "@/features/stadistics/application/stadistics.application";
import { stadisticsRepository } from "@/features/stadistics/repositories/stadistics.repository";
import type { ReportingPeriod } from "@/features/stadistics/types/stadistics-overview.types";

const application = createStadisticsApplication(stadisticsRepository);

export async function GET(request: Request): Promise<Response> {
  try {
    const { workspaceId, userId } = await getServerContext();
    const url = new URL(request.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");

    if (from === null || to === null) {
      return Response.json(
        { ok: false, error: "INVALID_REPORTING_PERIOD" },
        { status: 400 }
      );
    }

    const period: ReportingPeriod = { from, to };
    const overview = await application.getOverview(workspaceId, userId, period);

    return Response.json({ ok: true, overview });
  } catch (error) {
    if (error instanceof InvalidReportingPeriodError) {
      return Response.json(
        { ok: false, error: "INVALID_REPORTING_PERIOD" },
        { status: 400 }
      );
    }

    console.error("STADISTICS_OVERVIEW_FAILED", error);

    return Response.json(
      { ok: false, error: "STADISTICS_OVERVIEW_FAILED" },
      { status: 500 }
    );
  }
}