import { NextResponse } from "next/server";
import { renovarLease } from "@/core/ai-engine/server/ai-engine.server";
import { getUser } from "@/core/auth/server/get-user";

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
    const { attemptId, workerId, leaseTtlSeconds, fencingToken } = body;

    if (!attemptId || !workerId || fencingToken === undefined) {
      return NextResponse.json(
        { ok: false, error: "ATTEMPT_ID_WORKER_ID_AND_FENCING_TOKEN_REQUIRED" },
        { status: 400 },
      );
    }

    if (workerId !== user.id) {
      return NextResponse.json(
        { ok: false, error: "WORKER_ID_MISMATCH" },
        { status: 403 },
      );
    }

    const lease = await renovarLease(
      attemptId,
      workerId,
      fencingToken,
      leaseTtlSeconds ?? 300,
    );

    return NextResponse.json({ ok: true, lease }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";

    let status = 500;
    if (message === "ATTEMPT_NOT_FOUND") {
      status = 404;
    } else if (message === "NOT_LEASE_OWNER") {
      status = 403;
    } else if (message === "LEASE_EXPIRED") {
      status = 410;
    } else if (message === "ATTEMPT_TERMINAL") {
      status = 409;
    } else if (message === "FENCING_STALE") {
      status = 409;
    }

    return NextResponse.json(
      { ok: false, error: message },
      { status },
    );
  }
}
