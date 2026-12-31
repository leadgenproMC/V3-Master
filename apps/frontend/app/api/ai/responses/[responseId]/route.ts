import { NextResponse } from "next/server";
import { closeRespuesta } from "@/core/ai-engine/server/ai-engine.server";
import { getUser } from "@/core/auth/server/get-user";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ responseId: string }> },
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
    const { responseId } = await params;
    const { workerId, fencingToken } = body;

    if (!responseId) {
      return NextResponse.json(
        { ok: false, error: "RESPONSE_ID_REQUIRED" },
        { status: 400 },
      );
    }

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

    const response = await closeRespuesta(responseId, user.id, workerId, fencingToken);

    return NextResponse.json({ ok: true, response }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";

    let status = 500;
    if (message === "RESPONSE_NOT_FOUND") {
      status = 404;
    } else if (message === "RESPONSE_ALREADY_CLOSED") {
      status = 409;
    } else if (message === "RESPONSE_NOT_OWNER") {
      status = 403;
    }

    return NextResponse.json(
      { ok: false, error: message },
      { status },
    );
  }
}
