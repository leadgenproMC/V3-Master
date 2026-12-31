import { getServerContext } from "@/core/context/server-context";

import {
  getStrategyResultApplication,
} from "@/features/strategy-ai/application/get-strategy-result.application";
import {
  strategyResultIdSchema,
} from "@/features/strategy-ai/contracts/strategy-ai.schema";

import { resolveStrategyError } from "../strategy-error";

interface StrategyResultRouteContext {
  params: Promise<{
    strategyResultId: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: StrategyResultRouteContext
) {
  try {
    const {
      workspaceId,
      userId,
    } = await getServerContext();

    const { strategyResultId } = await params;

    const parsedId = strategyResultIdSchema.safeParse(
      strategyResultId
    );

    if (!parsedId.success) {
      return Response.json(
        {
          ok: false,
          error: "STRATEGY_RESULT_ID_INVALID",
        },
        { status: 400 }
      );
    }

    const view = await getStrategyResultApplication({
      workspaceId,
      userId,
      strategyResultId: parsedId.data,
    });

    if (!view) {
      return Response.json(
        {
          ok: false,
          error: "STRATEGY_RESULT_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    return Response.json({
      ok: true,
      strategyResult: view.strategyResult,
      selection: view.selection,
    });
  } catch (error) {
    console.error("GET STRATEGY RESULT ERROR:", error);

    const resolved = resolveStrategyError(error);

    return Response.json(
      {
        ok: false,
        error: resolved.error,
      },
      { status: resolved.status }
    );
  }
}
