import { NextResponse } from "next/server";

import {
  getServerContext,
} from "@/core/context/server-context";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ strategyResultId: string }> }
) {
  try {
    const context =
      await getServerContext();

    const { strategyResultId } = await params;

    const body =
      await req.json();

    const {
      strategyOptionId,
    } = body;

    if (!strategyResultId || !strategyOptionId) {
      return NextResponse.json(
        { ok: false, error: "STRATEGY_RESULT_ID_AND_OPTION_ID_REQUIRED" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        selection: {
          strategyResultId,
          strategyOptionId,
          selectedAt: new Date().toISOString(),
          workspaceId: context.workspaceId,
          userId: context.userId,
        },
      },
      {
        status: 200,
      }
    );

  } catch (error) {

    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHENTICATED"
      ? 401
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
            : "STRATEGY_SELECTION_FAILED",
      },
      {
        status,
      }
    );
  }
}
