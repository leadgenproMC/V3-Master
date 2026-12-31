import { NextResponse } from "next/server";
import { getUser } from "@/core/auth/server/get-user";
import {
  crearConversacion,
  listConversaciones,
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
    const { workspaceId, organizationId, title } = body;

    if (!workspaceId) {
      return NextResponse.json(
        { ok: false, error: "WORKSPACE_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const conversation = await crearConversacion({
      workspaceId,
      userId: user.id,
      organizationId: organizationId ?? null,
      title: title ?? null,
    });

    return NextResponse.json({ ok: true, conversation }, { status: 201 });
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
    const workspaceId = searchParams.get("workspaceId");

    if (!workspaceId) {
      return NextResponse.json(
        { ok: false, error: "WORKSPACE_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const conversations = await listConversaciones(workspaceId, user.id);

    return NextResponse.json({ ok: true, conversations }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 },
    );
  }
}
