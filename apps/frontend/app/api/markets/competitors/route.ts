import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerContext } from "@/core/context/server-context";

import {
  createCompetitorApplication,
} from "@/features/markets/application/create-competitor.application";
import {
  getCompetitorsApplication,
} from "@/features/markets/application/get-competitors.application";
import { createCompetitorInputSchema } from "@/features/markets/contracts/competitor.schema";

export async function GET() {
  try {
    const context = await getServerContext();
    const { workspaceId, userId } = context;

    const competitors =
      await getCompetitorsApplication({
        workspaceId,
        userId,
      });

    return NextResponse.json(
      {
        ok: true,
        competitors,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error obteniendo competidores";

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
      createCompetitorInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Datos de competidor inválidos",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const competitor =
      await createCompetitorApplication({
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
        status: 201,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Error creando competidor";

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
