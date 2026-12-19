import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  createGeoAnalysisApplication,
} from "@/features/markets/application/create-geo-analysis.application";
import {
  getGeoAnalysesApplication,
} from "@/features/markets/application/get-geo-analyses.application";
import { createGeoAnalysisInputSchema } from "@/features/markets/contracts/geo-scenario.schema";

export async function GET() {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const analyses =
      await getGeoAnalysesApplication({
        workspaceId,
        userId,
      });

    return NextResponse.json(
      {
        ok: true,
        analyses,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo análisis geográficos";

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
      createGeoAnalysisInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de análisis geográfico inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const analysis =
      await createGeoAnalysisApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        analysis,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando análisis geográfico";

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
