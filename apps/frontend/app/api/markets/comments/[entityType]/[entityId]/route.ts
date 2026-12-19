import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  createCollaborationCommentApplication,
} from "@/features/markets/application/collaboration-comments.application";
import {
  getCollaborationCommentsApplication,
} from "@/features/markets/application/collaboration-comments.application";
import { createCollaborationCommentInputSchema } from "@/features/markets/contracts/alerts-panels-collaboration.schema";

interface RouteParams {
  params: Promise<{
    entityType: string;
    entityId: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { entityType, entityId } = await params;

    const comments =
      await getCollaborationCommentsApplication({
        workspaceId,
        userId,
        entityType,
        entityId,
      });

    return NextResponse.json(
      {
        ok: true,
        comments,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo comentarios";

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

export async function POST(
  request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { entityType, entityId } = await params;

    const body = await request.json();

    const parsed =
      createCollaborationCommentInputSchema.safeParse({
        ...body,
        entity_type: entityType,
        entity_id: entityId,
      });

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de comentario inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const comment =
      await createCollaborationCommentApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        comment,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando comentario";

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
