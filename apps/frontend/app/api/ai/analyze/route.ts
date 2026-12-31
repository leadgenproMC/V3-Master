import { NextResponse } from "next/server";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  analyzeDiscoveryApplication,
} from "@/features/lead-generator/application/analyze-discovery.application";

import {
  getLeadApplication,
} from "@/features/lead-finder/application/get-lead.application";

import {
  analyzeWithAIEngineServer,
  AIEngineError,
  crearConversacion,
  listConversaciones,
  getConversacion,
  archivarConversacion,
  crearIntento,
  getIntentos,
  getIntentoActivo,
  crearRespuesta,
  getRespuesta,
  seleccionarIntento,
  getSeleccionActual,
  getHistorialSelecciones,
  adquirirLease,
  renovarLease,
  tomarControlLease,
  cancelarOperacion,
  interrumpirOperacion,
  completarOperacion,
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

    // Validación de prospecto para capacidades prospecto-específicas.
    // El identificador enviado por el cliente no se usa directamente;
    // se valida contra el servidor antes de usarlo en persistencia o recuperación.
    let validatedProspectId: string | null = null;

    if (capability === "prospect_analysis") {
      const rawProspectId =
        bodyContext &&
        typeof bodyContext === "object" &&
        "prospect_id" in bodyContext
          ? (bodyContext as Record<string, unknown>)["prospect_id"]
          : null;

      if (typeof rawProspectId !== "string" || rawProspectId.length === 0) {
        return NextResponse.json(
          { ok: false, error: "PROSPECT_ID_REQUIRED" },
          { status: 400 }
        );
      }

      const lead = await getLeadApplication({
        workspaceId,
        leadId: rawProspectId,
        userId: context.userId,
      });

      if (!lead) {
        return NextResponse.json(
          { ok: false, error: "LEAD_NOT_FOUND" },
          { status: 404 }
        );
      }

      validatedProspectId = rawProspectId;
    }

    const response =
      await analyzeWithAIEngineServer(
        {
          workspace_id: workspaceId,
          tenant_type: "b2b",
          owner_type: "organization",
          owner_id: workspaceId,
          capability,
          question,
          context: {
            ...(bodyContext ?? {}),
            ...(validatedProspectId !== null ? { prospect_id: validatedProspectId } : {}),
          },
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
