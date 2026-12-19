import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  getReportByIdApplication,
} from "@/features/markets/application/get-report-by-id.application";
import {
  updateReportApplication,
} from "@/features/markets/application/update-report.application";
import {
  deleteReportApplication,
} from "@/features/markets/application/delete-report.application";
import { updateReportInputSchema } from "@/features/markets/contracts/report.schema";

interface RouteParams {
  params: Promise<{
    reportId: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { reportId } = await params;

    const report =
      await getReportByIdApplication({
        workspaceId,
        userId,
        reportId,
      });

    if (!report) {
      return NextResponse.json(
        {
          ok: false,
          error: "Informe no encontrado",
        },
        {
          status: 404,
        }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        report,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo informe";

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

export async function PATCH(
  request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { reportId } = await params;

    const body = await request.json();

    const parsed =
      updateReportInputSchema.safeParse({
        ...body,
        id: reportId,
        workspace_id: workspaceId,
        user_id: userId,
      });

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de actualización inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const report =
      await updateReportApplication({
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
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error actualizando informe";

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

export async function DELETE(
  _request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { reportId } = await params;

    await deleteReportApplication({
      workspaceId,
      userId,
      reportId,
    });

    return NextResponse.json(
      {
        ok: true,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error eliminando informe";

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
