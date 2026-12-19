import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  createConversationApplication,
} from "@/features/markets/application/create-conversation.application";
import {
  getConversationsApplication,
} from "@/features/markets/application/get-conversations.application";
import { createConversationInputSchema } from "@/features/markets/contracts/conversation.schema";

export async function GET() {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const conversations =
      await getConversationsApplication({
        workspaceId,
        userId,
      });

    return NextResponse.json(
      {
        ok: true,
        conversations,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo conversaciones";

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
      createConversationInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de conversación inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const conversation =
      await createConversationApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        conversation,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando conversación";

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
