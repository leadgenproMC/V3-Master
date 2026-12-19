import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  askQuestionApplication,
} from "@/features/markets/application/ask-question.application";
import {
  getMessagesApplication,
} from "@/features/markets/application/get-messages.application";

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
    const { conversationId } = await params;

    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const messages =
      await getMessagesApplication(conversationId, userId, workspaceId);

    return NextResponse.json(
      {
        ok: true,
        messages,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHENTICATED"
      ? 401
      : 500;

    return NextResponse.json(
      {
        ok: false,
        error:
          message === "UNAUTHENTICATED"
            ? "UNAUTHENTICATED"
            : message,
      },
      {
        status,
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
    const { conversationId } = await params;

    const body = await request.json();

    const { question, contextResearchIds } = body;

    if (!question || typeof question !== "string") {
      return NextResponse.json(
        {
          ok: false,
          error: "Pregunta requerida",
        },
        {
          status: 400,
        }
      );
    }

    const result =
      await askQuestionApplication({
        workspaceId,
        userId,
        conversationId,
        question,
        contextResearchIds: contextResearchIds ?? [],
      });

    return NextResponse.json(
      {
        ok: true,
        conversationId: result.conversationId,
        userMessage: result.userMessage,
        assistantMessage: result.assistantMessage,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error enviando pregunta";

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
