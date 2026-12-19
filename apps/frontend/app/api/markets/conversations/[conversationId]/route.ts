import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  getConversationByIdApplication,
} from "@/features/markets/application/get-conversation-by-id.application";
import {
  deleteConversationApplication,
} from "@/features/markets/application/delete-conversation.application";

interface RouteParams {
  params: Promise<{
    conversationId: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { conversationId } = await params;

    const conversation =
      await getConversationByIdApplication({
        workspaceId,
        userId,
        conversationId,
      });

    if (!conversation) {
      return NextResponse.json(
        {
          ok: false,
          error: "Conversación no encontrada",
        },
        {
          status: 404,
        }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        conversation,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo conversación";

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
    const { conversationId } = await params;

    await deleteConversationApplication({
      workspaceId,
      userId,
      conversationId,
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
        : "Error eliminando conversación";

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
