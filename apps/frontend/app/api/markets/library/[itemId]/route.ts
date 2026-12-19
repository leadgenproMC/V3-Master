import { NextResponse } from "next/server";

import { getServerContext } from "@/core/context/server-context";

import {
  getKnowledgeItemByIdApplication,
} from "@/features/markets/application/get-knowledge-item-by-id.application";
import {
  updateKnowledgeItemApplication,
} from "@/features/markets/application/update-knowledge-item.application";
import {
  deleteKnowledgeItemApplication,
} from "@/features/markets/application/delete-knowledge-item.application";
import { updateKnowledgeItemInputSchema } from "@/features/markets/contracts/knowledge.schema";

interface RouteParams {
  params: Promise<{
    itemId: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: RouteParams
) {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;
    const { itemId } = await params;

    const item =
      await getKnowledgeItemByIdApplication({
        workspaceId,
        userId,
        itemId,
      });

    if (!item) {
      return NextResponse.json(
        {
          ok: false,
          error: "Elemento no encontrado",
        },
        {
          status: 404,
        }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        item,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo elemento";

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
    const { itemId } = await params;

    const body = await request.json();

    const parsed =
      updateKnowledgeItemInputSchema.safeParse({
        ...body,
        id: itemId,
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

    const item =
      await updateKnowledgeItemApplication({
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
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error actualizando elemento";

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
    const { itemId } = await params;

    await deleteKnowledgeItemApplication({
      workspaceId,
      userId,
      itemId,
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
        : "Error eliminando elemento";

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
