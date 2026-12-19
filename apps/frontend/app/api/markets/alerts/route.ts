import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  createAlertApplication,
} from "@/features/markets/application/create-alert.application";
import {
  getAlertsApplication,
} from "@/features/markets/application/get-alerts.application";
import { createAlertInputSchema } from "@/features/markets/contracts/alerts-panels-collaboration.schema";

export async function GET(request: Request) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get("unread") === "true";

    const alerts =
      await getAlertsApplication({
        workspaceId,
        userId,
        unreadOnly,
      });

    return NextResponse.json(
      {
        ok: true,
        alerts,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo alertas";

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

export async function POST(request: Request) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const body = await request.json();

    const parsed =
      createAlertInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de alerta inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const alert =
      await createAlertApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        alert,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando alerta";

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
