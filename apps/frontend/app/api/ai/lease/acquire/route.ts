import { NextResponse } from "next/server";
import { getUser } from "@/core/auth/server/get-user";
import {
  adquirirLease,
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
    const { attemptId, workerId, leaseTtlSeconds } = body;

    if (!attemptId || !workerId) {
      return NextResponse.json(
        { ok: false, error: "ATTEMPT_ID_AND_WORKER_ID_REQUIRED" },
        { status: 400 },
      );
    }

    if (workerId !== user.id) {
      return NextResponse.json(
        { ok: false, error: "WORKER_ID_MISMATCH" },
        { status: 403 },
      );
    }

    const lease = await adquirirLease(attemptId, workerId, leaseTtlSeconds);

    return NextResponse.json({ ok: true, lease }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 400 },
    );
  }
}
