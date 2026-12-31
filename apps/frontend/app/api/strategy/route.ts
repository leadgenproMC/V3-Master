import { NextResponse } from "next/server";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  executeStrategyApplication,
} from "@/features/strategy-ai/application/execute-strategy.application";

export async function POST(req: Request) {
  try {
    const body =
      await req.json();

    const {
      workspaceId,
      prospectWorkspaceId,
      userInput,
    } = body;

    if (!workspaceId || !prospectWorkspaceId) {
      return NextResponse.json(
        { ok: false, error: "WORKSPACE_ID_AND_PROSPECT_WORKSPACE_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const context =
      await getServerContext(workspaceId);

    const userId =
      context.userId;

    const strategyResult =
      await executeStrategyApplication({
        workspaceId,
        prospectWorkspaceId,
        userId,
        userInput,
      });

    return NextResponse.json(
      {
        ok: true,
        strategyResult,
      },
      {
        status: 200,
      }
    );

  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHENTICATED"
      ? 401
      : message === "WORKSPACE_NOT_FOUND"
        ? 404
        : message === "WORKSPACE_ACCESS_DENIED"
          ? 404
          : message === "PROSPECT_NOT_FOUND_FOR_WORKSPACE"
            ? 404
            : message === "STRATEGY_RESULT_NOT_FOUND"
              ? 404
              : message === "STRATEGY_OPTION_NOT_FOUND"
                ? 404
                : 500;

    console.error(
      "STRATEGY GENERATION ERROR:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          message === "UNAUTHENTICATED"
            ? "UNAUTHENTICATED"
            : message === "WORKSPACE_NOT_FOUND"
              ? "WORKSPACE_NOT_FOUND"
              : message === "WORKSPACE_ACCESS_DENIED"
                ? "WORKSPACE_ACCESS_DENIED"
                : message === "PROSPECT_NOT_FOUND_FOR_WORKSPACE"
                  ? "PROSPECT_NOT_FOUND_FOR_WORKSPACE"
                  : "STRATEGY_GENERATION_FAILED",
      },
      {
        status,
      }
    );
  }
}
