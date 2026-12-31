import { NextResponse } from "next/server";
import { getUser } from "@/core/auth/server/get-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  crearIntento,
  getIntentos,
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
    const { operationId, conversationId, attemptNo, retryNo } = body;

    if (!operationId || !conversationId || attemptNo === undefined) {
      return NextResponse.json(
        { ok: false, error: "OPERATION_ID, CONVERSATION_ID AND ATTEMPT_NO_REQUIRED" },
        { status: 400 },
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

    const attempt = await crearIntento({
      operationId,
      conversationId,
      userId: user.id,
      workspaceId: conversation.workspace_id,
      workerId: user.id,
      attemptNo,
      retryNo: retryNo ?? 0,
    });

    return NextResponse.json({ ok: true, attempt }, { status: 201 });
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
    const operationId = searchParams.get("operationId");

    if (!operationId) {
      return NextResponse.json(
        { ok: false, error: "OPERATION_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const attempts = await getIntentos(operationId);

    return NextResponse.json({ ok: true, attempts }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 },
    );
  }
}
