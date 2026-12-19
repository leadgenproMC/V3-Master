import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerContext } from "@/core/context/server-context";

import {
  getCompetitorByIdApplication,
} from "@/features/markets/application/get-competitor-by-id.application";
import {
  updateCompetitorApplication,
} from "@/features/markets/application/update-competitor.application";
import {
  deleteCompetitorApplication,
} from "@/features/markets/application/delete-competitor.application";
import { updateCompetitorInputSchema } from "@/features/markets/contracts/competitor.schema";

interface RouteParams {
  params: Promise<{
    competitorId: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { competitorId } = await params;

    const competitor =
      await getCompetitorByIdApplication({
        workspaceId,
        userId,
        competitorId,
      });

    if (!competitor) {
      return NextResponse.json(
        {
          ok: false,
          error: "Competidor no encontrado",
        },
        {
          status: 404,
        }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        competitor,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo competidor";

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
    const { competitorId } = await params;

    const body = await request.json();

    const parsed =
      updateCompetitorInputSchema.safeParse({
        ...body,
        id: competitorId,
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

    const competitor =
      await updateCompetitorApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        competitor,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error actualizando competidor";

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
    const { competitorId } = await params;

    await deleteCompetitorApplication({
      workspaceId,
      userId,
      competitorId,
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
        : "Error eliminando competidor";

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
