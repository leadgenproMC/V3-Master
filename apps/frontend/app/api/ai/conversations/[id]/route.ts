import { NextResponse } from "next/server";
import {
  getConversacion,
  archivarConversacion,
} from "@/core/ai-engine/server/ai-engine.server";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get("workspaceId");
    const userId = searchParams.get("userId");

    if (!workspaceId || !userId) {
      return NextResponse.json(
        { ok: false, error: "WORKSPACE_ID_AND_USER_ID_REQUIRED" },
        { status: 400 }
      );
    }

    const { id } = await params;

    const conversation = await getConversacion(
      id,
      workspaceId,
      userId,
    );

    if (!conversation) {
      return NextResponse.json(
        { ok: false, error: "CONVERSATION_NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, conversation }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get("workspaceId");

    if (!workspaceId) {
      return NextResponse.json(
        { ok: false, error: "WORKSPACE_ID_REQUIRED" },
        { status: 400 }
      );
    }

    const { id } = await params;

    await archivarConversacion(id, workspaceId);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 }
    );
  }
}
