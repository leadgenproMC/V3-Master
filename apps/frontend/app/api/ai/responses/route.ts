import { NextResponse } from "next/server";
import { getUser } from "@/core/auth/server/get-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  crearRespuesta,
  getRespuesta,
} from "@/core/ai-engine/server/ai-engine.server";

export async function POST(req: Request) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "UNAUTHENTICATED" },
        { status: 401 },
      );
    }

    const body = await req.json();
    const { conversationId, operationId, attemptId, input, workerId, fencingToken } = body;

    if (!conversationId || !operationId || !attemptId || !input || !workerId || fencingToken === undefined) {
      return NextResponse.json(
        { ok: false, error: "CONVERSATION_ID, OPERATION_ID, ATTEMPT_ID, INPUT, WORKER_ID AND FENCING_TOKEN_REQUIRED" },
        { status: 400 },
      );
    }

    if (workerId !== user.id) {
      return NextResponse.json(
        { ok: false, error: "WORKER_ID_MISMATCH" },
        { status: 403 },
      );
    }

    // Validar que la conversación existe y pertenece al usuario
    const supabase = await createSupabaseServerClient();
    const { data: conversation, error: convError } = await supabase
      .from("ai_conversations")
      .select("workspace_id")
      .eq("id", conversationId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (convError || !conversation) {
      return NextResponse.json(
        { ok: false, error: "CONVERSATION_NOT_FOUND_OR_ACCESS_DENIED" },
        { status: 404 },
      );
    }

    const response = await crearRespuesta({
      conversationId,
      operationId,
      attemptId,
      userId: user.id,
      workspaceId: conversation.workspace_id,
      workerId,
      fencingToken,
      input,
    });

    return NextResponse.json({ ok: true, response }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "UNAUTHENTICATED" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(req.url);
    const responseId = searchParams.get("responseId");

    if (!responseId) {
      return NextResponse.json(
        { ok: false, error: "RESPONSE_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const response = await getRespuesta(responseId);

    if (!response) {
      return NextResponse.json(
        { ok: false, error: "RESPONSE_NOT_FOUND" },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, response }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 },
    );
  }
}
