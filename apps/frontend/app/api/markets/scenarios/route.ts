import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  createScenarioApplication,
} from "@/features/markets/application/create-scenario.application";
import {
  getScenariosApplication,
} from "@/features/markets/application/get-scenarios.application";
import { createScenarioInputSchema } from "@/features/markets/contracts/geo-scenario.schema";

export async function GET() {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const scenarios =
      await getScenariosApplication({
        workspaceId,
        userId,
      });

    return NextResponse.json(
      {
        ok: true,
        scenarios,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo escenarios";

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
      createScenarioInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de escenario inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const scenario =
      await createScenarioApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        scenario,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando escenario";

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
