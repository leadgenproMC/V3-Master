import { NextResponse } from "next/server";
import { getUser } from "@/core/auth/server/get-user";
import {
  cancelarOperacion,
} from "@/core/ai-engine/server/ai-engine.server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ operationId: string }> },
) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "UNAUTHENTICATED" },
        { status: 401 },
      );
    }

    const body = await req.json();
    const { operationId } = await params;

    if (!operationId) {
      return NextResponse.json(
        { ok: false, error: "OPERATION_ID_REQUIRED" },
        { status: 400 },
      );
    }

    await cancelarOperacion(operationId, user.id);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 },
    );
  }
}
