import { NextResponse } from "next/server";
import {
  getSeleccionActual,
} from "@/core/ai-engine/server/ai-engine.server";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const operationId = searchParams.get("operationId");

    if (!operationId) {
      return NextResponse.json(
        { ok: false, error: "OPERATION_ID_REQUIRED" },
        { status: 400 }
      );
    }

    const selection = await getSeleccionActual(operationId);

    if (!selection) {
      return NextResponse.json(
        { ok: false, error: "NO_SELECTION_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, selection }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 }
    );
  }
}
