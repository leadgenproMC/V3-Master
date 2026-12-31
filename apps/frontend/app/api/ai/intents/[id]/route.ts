import { NextResponse } from "next/server";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: attemptId } = await params;

    if (!attemptId) {
      return NextResponse.json(
        { ok: false, error: "ATTEMPT_ID_REQUIRED" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { ok: false, error: "DIRECT_ATTEMPT_UPDATE_NOT_ALLOWED" },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "UNKNOWN_ERROR" },
      { status: 500 }
    );
  }
}
