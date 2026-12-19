import { NextResponse } from "next/server";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  analyzeWithAIEngineServer,
} from "@/core/ai-engine/server/ai-engine.server";

export async function POST(req: Request) {
  try {
    const body =
      await req.json();

    const {
      prospectWorkspaceId,
    } = body;

    if (!prospectWorkspaceId) {
      return NextResponse.json(
        { ok: false, error: "WORKSPACE_ID_REQUIRED" },
        { status: 400 }
      );
    }

    const context =
      await getServerContext(prospectWorkspaceId);

    const workspaceId =
      context.workspaceId;

    const response =
      await analyzeWithAIEngineServer(
        {
          workspace_id: workspaceId,
          tenant_type: "b2b",
          owner_type: "organization",
          owner_id: workspaceId,
          capability: "strategy",
          question:
            "Genera una estrategia comercial para este prospecto con opciones de canal (email, whatsapp, social), objetivo, justificación, propuesta de valor y siguiente paso.",
          context: {
            workspace_id: workspaceId,
          },
        }
      );

    return NextResponse.json(
      {
        ok: true,
        strategyResult: response.result,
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
              : "STRATEGY_GENERATION_FAILED",
      },
      {
        status,
      }
    );
  }
}
