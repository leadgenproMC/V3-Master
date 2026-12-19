import { NextResponse } from "next/server";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  analyzeDiscoveryApplication,
} from "@/features/lead-generator/application/analyze-discovery.application";

import {
  analyzeWithAIEngineServer,
  AIEngineError,
} from "@/core/ai-engine/server/ai-engine.server";

export async function POST(req: Request) {
  try {
    const context =
      await getServerContext();

    const body =
      await req.json();

    const {
      capability,
      question,
      context: bodyContext,
      language,
      messages,
      prospectId,
    } = body;

    if (!capability || !question) {
      return NextResponse.json(
        { ok: false, error: "CAPABILITY_AND_QUESTION_REQUIRED" },
        { status: 400 }
      );
    }

    if (capability === "discovery_analysis") {
      const response =
        await analyzeDiscoveryApplication({
          workspaceId: context.workspaceId,
          userId: context.userId,
          prospectId: prospectId ?? undefined,
          question,
          language,
          messages: messages ?? [],
        });

      return NextResponse.json(
        { ok: true, ...response },
        { status: 200 }
      );
    }

    const workspaceId =
      context.workspaceId;

    const response =
      await analyzeWithAIEngineServer(
        {
          workspace_id: workspaceId,
          tenant_type: "b2b",
          owner_type: "organization",
          owner_id: workspaceId,
          capability,
          question,
          context: bodyContext ?? {},
          language,
          messages: messages ?? [],
        }
      );

    return NextResponse.json(
      { ok: true, ...response },
      { status: 200 }
    );

  } catch (error) {

    const message = error instanceof Error ? error.message : "";

    let status = 500;
    let publicError = "AI_ANALYZE_FAILED";

    if (error instanceof AIEngineError) {
      status = error.status;
      publicError = error.code;
    } else if (message === "UNAUTHENTICATED") {
      status = 401;
      publicError = "UNAUTHENTICATED";
    } else if (message === "AI_FEATURE_NOT_ENABLED") {
      status = 403;
      publicError = "AI_FEATURE_NOT_ENABLED";
    } else if (message === "USER_IDENTITY_MISMATCH") {
      status = 403;
      publicError = "USER_IDENTITY_MISMATCH";
    } else if (message === "LEAD_NOT_FOUND") {
      status = 404;
      publicError = "LEAD_NOT_FOUND";
    } else if (message === "INVALID_DISCOVERY_QUESTION") {
      status = 400;
      publicError = "INVALID_DISCOVERY_QUESTION";
    } else if (message === "WORKSPACE_ACCESS_DENIED") {
      status = 403;
      publicError = "WORKSPACE_ACCESS_DENIED";
    }

    console.error(
      "AI ANALYZE ERROR:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error: publicError,
      },
      {
        status,
      }
    );
  }
}
