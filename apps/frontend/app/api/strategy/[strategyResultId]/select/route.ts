import { NextResponse } from "next/server";
import { z } from "zod";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  selectStrategyOptionApplication,
} from "@/features/strategy-ai/application/select-strategy-option.application";

import {
  strategyResultIdSchema,
  selectStrategyOptionRequestSchema,
} from "@/features/strategy-ai/contracts/strategy-ai.schema";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ strategyResultId: string }> }
) {
  try {
    const context =
      await getServerContext();

    const { workspaceId, userId } = context;

    const { strategyResultId } = await params;

    const parsedId = strategyResultIdSchema.safeParse(
      strategyResultId
    );

    if (!parsedId.success) {
      return NextResponse.json(
        { ok: false, error: "STRATEGY_RESULT_ID_INVALID" },
        { status: 400 }
      );
    }

    const body =
      await req.json();

    const parsedOption = selectStrategyOptionRequestSchema.safeParse(body);

    if (!parsedOption.success) {
      return NextResponse.json(
        { ok: false, error: "STRATEGY_OPTION_ID_INVALID" },
        { status: 400 }
      );
    }

    const { strategyOptionId } = parsedOption.data;

    const selection =
      await selectStrategyOptionApplication({
        workspaceId,
        userId,
        strategyResultId: parsedId.data,
        strategyOptionId,
      });

    return NextResponse.json(
      {
        ok: true,
        selection,
      },
      {
        status: 200,
      }
    );

  } catch (error) {

    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHENTICATED"
      ? 401
      : message === "WORKSPACE_ACCESS_DENIED"
        ? 404
        : message === "STRATEGY_RESULT_NOT_FOUND"
          ? 404
          : message === "STRATEGY_OPTION_NOT_FOUND"
            ? 404
            : 500;

    console.error(
      "STRATEGY SELECTION ERROR:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          message === "UNAUTHENTICATED"
            ? "UNAUTHENTICATED"
            : message === "WORKSPACE_ACCESS_DENIED"
              ? "WORKSPACE_ACCESS_DENIED"
              : message === "STRATEGY_RESULT_NOT_FOUND"
                ? "STRATEGY_RESULT_NOT_FOUND"
                : message === "STRATEGY_OPTION_NOT_FOUND"
                  ? "STRATEGY_OPTION_NOT_FOUND"
                  : "STRATEGY_SELECTION_FAILED",
      },
      {
        status,
      }
    );
  }
}
