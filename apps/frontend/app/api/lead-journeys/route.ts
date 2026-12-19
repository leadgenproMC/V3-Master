import { NextResponse } from "next/server";

import {
  startLeadJourney,
} from "@/core/lead-journey/services/lead-journey.service";

import {
  getUser,
} from "@/core/auth/server/get-user";

export async function POST(
  request: Request,
) {
  const user =
    await getUser();

  if (!user) {
    return NextResponse.json(
      { error: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const body =
    await request.json();

  const {
    workspaceId,
    prospectId,
    prospectName,
  } = body;

  if (!workspaceId) {
    return NextResponse.json(
      { error: "WORKSPACE_ID_REQUIRED" },
      { status: 400 },
    );
  }

  if (!prospectId) {
    return NextResponse.json(
      { error: "PROSPECT_ID_REQUIRED" },
      { status: 400 },
    );
  }

  try {
    const result =
      await startLeadJourney({
        workspaceId,
        userId: user.id,
        prospectId,
        prospectName,
      });

    return NextResponse.json(
      {
        leadJourney: result.leadJourney,
        creditsRemaining: result.creditsRemaining,
        message: "Lead Journey iniciado. Crédito reservado.",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al iniciar Lead Journey",
      },
      { status: 400 },
    );
  }
}
