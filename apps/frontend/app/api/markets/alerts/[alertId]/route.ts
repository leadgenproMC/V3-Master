import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  markAlertReadApplication,
} from "@/features/markets/application/get-alerts.application";

interface RouteParams {
  params: Promise<{
    alertId: string;
  }>;
}

export async function PATCH(
  _request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { alertId } = await params;

    const alert =
      await markAlertReadApplication({
        workspaceId,
        userId,
        alertId,
      });

    return NextResponse.json(
      {
        ok: true,
        alert,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error marcando alerta como leída";

    return NextResponse.json(
      {
        ok: false,
        error: message,
      },
      {
        status: 500,
      }
    );
  }
}
