import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  createReportApplication,
} from "@/features/markets/application/create-report.application";
import {
  getReportsApplication,
} from "@/features/markets/application/get-reports.application";
import { createReportInputSchema } from "@/features/markets/contracts/report.schema";

export async function GET() {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const reports =
      await getReportsApplication({
        workspaceId,
        userId,
      });

    return NextResponse.json(
      {
        ok: true,
        reports,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo informes";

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
      createReportInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de informe inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const report =
      await createReportApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        report,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando informe";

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
