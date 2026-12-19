import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  createDashboardPanelApplication,
} from "@/features/markets/application/create-dashboard-panel.application";
import {
  getDashboardPanelsApplication,
} from "@/features/markets/application/get-dashboard-panels.application";
import { createDashboardPanelInputSchema } from "@/features/markets/contracts/alerts-panels-collaboration.schema";

export async function GET() {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const panels =
      await getDashboardPanelsApplication({
        workspaceId,
        userId,
      });

    return NextResponse.json(
      {
        ok: true,
        panels,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo paneles";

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
      createDashboardPanelInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de panel inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const panel =
      await createDashboardPanelApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        panel,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando panel";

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
