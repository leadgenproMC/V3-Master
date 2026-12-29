import { NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  analyzeWithAIEngineServer,
} from "@/core/ai-engine/server/ai-engine.server";
import { engineStrategyResultSchema } from "@/core/ai-engine/contracts/strategy.contract";

import {
  getProspectWorkspaceService,
} from "@/features/prospect-workspace/services/get-prospect-workspace.service";

export async function POST(req: Request) {
  try {
    const body =
      await req.json();

    const {
      workspaceId,
      prospectWorkspaceId,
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

    await getProspectWorkspaceService(
      workspaceId,
      prospectWorkspaceId,
      userId,
    );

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
            prospect_id: prospectWorkspaceId,
          },
        }
      );

    const validatedStrategy =
      engineStrategyResultSchema.parse(response.result);

    return NextResponse.json(
      {
        ok: true,
        strategyResult: validatedStrategy,
      },
      {
        status: 200,
      }
    );

  } catch (error) {

    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: "AI_VALIDATION_FAILED",
        },
        {
          status: 502,
        }
      );
    }

    const message = error instanceof Error ? error.message : "";
    const isPostgrest116 =
      error instanceof Error &&
      "code" in error &&
      (error as { code?: string }).code === "PGRST116";
    const status = message === "UNAUTHENTICATED"
      ? 401
      : message === "WORKSPACE_NOT_FOUND"
        ? 404
        : message === "WORKSPACE_ACCESS_DENIED"
          ? 404
          : message === "PROSPECT_NOT_FOUND_FOR_WORKSPACE"
            ? 404
            : isPostgrest116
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
