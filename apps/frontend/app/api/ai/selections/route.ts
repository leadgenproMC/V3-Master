import { NextResponse } from "next/server";
import { getUser } from "@/core/auth/server/get-user";
import {
  seleccionarIntento as crearSeleccion,
  getHistorialSelecciones,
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
    const { operationId, attemptId, workerId, fencingToken } = body;

    if (!operationId || !attemptId || !workerId || fencingToken === undefined) {
      return NextResponse.json(
        { ok: false, error: "OPERATION_ID, ATTEMPT_ID, WORKER_ID AND FENCING_TOKEN_REQUIRED" },
        { status: 400 },
      );
    }

    if (workerId !== user.id) {
      return NextResponse.json(
        { ok: false, error: "WORKER_ID_MISMATCH" },
        { status: 403 },
      );
    }

    const selection = await crearSeleccion({
      operationId,
      attemptId,
      userId: user.id,
      workerId,
      fencingToken,
    });

    return NextResponse.json({ ok: true, selection }, { status: 201 });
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

    const history = await getHistorialSelecciones(operationId);

    return NextResponse.json({ ok: true, selections: history }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 },
    );
  }
}
