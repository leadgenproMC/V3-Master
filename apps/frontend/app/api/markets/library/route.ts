import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  createKnowledgeItemApplication,
} from "@/features/markets/application/create-knowledge-item.application";
import {
  getKnowledgeItemsApplication,
} from "@/features/markets/application/get-knowledge-items.application";
import { createKnowledgeItemInputSchema } from "@/features/markets/contracts/knowledge.schema";

export async function GET(request: Request) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const { searchParams } = new URL(request.url);
    const visibility = searchParams.get("visibility") as
      | "private"
      | "workspace"
      | "master"
      | undefined;
    const search = searchParams.get("search") || undefined;
    const tag = searchParams.get("tag") || undefined;

    const items =
      await getKnowledgeItemsApplication({
        workspaceId,
        userId,
        visibility,
        search,
        tag,
      });

    return NextResponse.json(
      {
        ok: true,
        items,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo elementos de la biblioteca";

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
      createKnowledgeItemInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de elemento de biblioteca inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const item =
      await createKnowledgeItemApplication({
        workspaceId,
        userId,
        request: parsed.data,
      });

    return NextResponse.json(
      {
        ok: true,
        item,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando elemento de biblioteca";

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
