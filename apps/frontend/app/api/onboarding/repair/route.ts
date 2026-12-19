import { NextResponse } from "next/server";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

export async function POST(
  request: Request
) {

  const supabase =
    await createSupabaseServerClient();

  const {
    data: {
      user,
    },
  } =
    await supabase.auth.getUser();

  if (!user) {

    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,
      },
    );

  }

  if (!user.email) {

    return NextResponse.json(
      {
        error: "User email missing",
      },
      {
        status: 400,
      },
    );

  }

  let body: { workspaceId?: string };

  try {

    body =
      await request.json();

  } catch {

    return NextResponse.json(
      {
        error: "Invalid request body",
      },
      {
        status: 400,
      },
    );

  }

  const workspaceId =
    body.workspaceId;

  if (!workspaceId || typeof workspaceId !== "string") {

    return NextResponse.json(
      {
        error: "workspaceId is required",
      },
      {
        status: 400,
      },
    );

  }

  try {

    /*
     * onboarding_repair es SECURITY DEFINER y obtiene la identidad
     * exclusivamente mediante auth.uid() (la sesión Supabase del
     * usuario autenticado). Valida membresía owner/admin internamente.
     */
    const {
      data: result,
      error: rpcError,
    } =
      await supabase.rpc(
        "onboarding_repair",
        {
          p_workspace_id: workspaceId,
        }
      );

    if (rpcError) {

      const message =
        rpcError instanceof Error
          ? rpcError.message
          : "Repair failed";

      if (
        message === "AUTHENTICATION_REQUIRED" ||
        message === "WORKSPACE_ACCESS_DENIED"
      ) {

        return NextResponse.json(
          {
            error: message,
          },
          {
            status: 403,
          },
        );

      }

      return NextResponse.json(
        {
          error: message,
        },
        {
          status: 500,
        },
      );

    }

    return NextResponse.json(
      {
        repaired: result?.[0]?.repaired ?? false,
        steps: result?.[0]?.steps ?? [],
        errors: result?.[0]?.errors ?? [],
      },
      {
        status: 200,
      },
    );

  } catch (error) {

    console.error(
      "ONBOARDING REPAIR ERROR",
      error
    );

    return NextResponse.json(
      {
        error: "Repair failed",
      },
      {
        status: 500,
      },
    );

  }

}
