import { NextResponse } from "next/server";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  analyzeWithAIEngineServer,
  AIEngineError,
} from "@/core/ai-engine/server/ai-engine.server";

import { getLeadApplication } from "@/features/lead-finder/application/get-lead.application";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ leadId: string }> }
) {
  try {
    const context =
      await getServerContext();

    const { leadId } = await params;

    const body =
      await req.json();

    if (!leadId) {
      return NextResponse.json(
        { ok: false, error: "LEAD_ID_REQUIRED" },
        { status: 400 }
      );
    }

    const workspaceId =
      context.workspaceId;

    const lead =
      await getLeadApplication({
        workspaceId,
        leadId,
        userId: context.userId,
      });

    if (!lead) {
      return NextResponse.json(
        { ok: false, error: "LEAD_NOT_FOUND" },
        { status: 404 }
      );
    }

    const response =
      await analyzeWithAIEngineServer(
        {
          workspace_id: workspaceId,
          tenant_type: "b2b",
          owner_type: "organization",
          owner_id: workspaceId,
          capability: "commercial_analysis",
          question:
            "¿Por qué debería seguir prestando atención a este lead y cuál debería ser el siguiente paso comercial?",
          context: {
            company: lead.companyName,
            location: lead.location,
            website: lead.website,
            email: lead.email,
            phone: lead.phone,
            status: lead.status,
            qualification: lead.qualification,
          },
        }
      );

    return NextResponse.json(
      {
        ok: true,
        intelligence: response.result,
      },
      {
        status: 200,
      }
    );

  } catch (error) {
    if (error instanceof AIEngineError) {
      return NextResponse.json(
        {
          ok: false,
          error: error.code,
        },
        {
          status: error.status,
        }
      );
    }

    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHENTICATED"
      ? 401
      : 500;

    console.error(
      "LEAD INTELLIGENCE ERROR:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          message === "UNAUTHENTICATED"
            ? "UNAUTHENTICATED"
            : "LEAD_INTELLIGENCE_FAILED",
      },
      {
        status,
      }
    );
  }
}
