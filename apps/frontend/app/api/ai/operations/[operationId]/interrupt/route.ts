import { NextResponse } from "next/server";
import { getUser } from "@/core/auth/server/get-user";
import {
  interrumpirOperacion,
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

    const { operationId } = await params;

    if (!operationId) {
      return NextResponse.json(
        { ok: false, error: "OPERATION_ID_REQUIRED" },
        { status: 400 },
      );
    }

    const { workerId, fencingToken } = await req.json();

    if (!workerId || fencingToken === undefined) {
      return NextResponse.json(
        { ok: false, error: "WORKER_ID_AND_FENCING_TOKEN_REQUIRED" },
        { status: 400 },
      );
    }

    if (workerId !== user.id) {
      return NextResponse.json(
        { ok: false, error: "WORKER_ID_MISMATCH" },
        { status: 403 },
      );
    }

    await interrumpirOperacion(operationId, workerId, fencingToken);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 },
    );
  }
}
