import { NextResponse } from "next/server";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  getServerContext,
} from "@/core/context/server-context";

type PromotionStatus =
  | "granted"
  | "pending"
  | "exhausted"
  | "inactive"
  | "not_found";

interface PromotionResult {
  granted: boolean;
  status: PromotionStatus;
  reason?: string;
}

async function getPromotionStatus(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
): Promise<PromotionResult> {

  const {
    data: eligibility,
    error: eligibilityError,
  } =
    await supabase
      .from("user_promotion_eligibility")
      .select("status, reason")
      .eq("user_id", userId)
      .eq("promotion_code", "FIRST_99_2026")
      .maybeSingle();

  if (eligibilityError || !eligibility) {

    return {
      granted: false,
      status: "not_found",
      reason: "PROMOTION_ELIGIBILITY_NOT_CHECKED",
    };

  }

  const status =
    eligibility.status as PromotionStatus;

  return {
    granted: status === "granted",
    status,
    reason: eligibility.reason ?? undefined,
  };

}

export async function POST(_req: Request) {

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

  const accountType =
    (user.user_metadata?.account_type as string | undefined) ??
    (user.user_metadata?.organization_name ? "business" : "individual");

  try {

    let workspaceId: string;
    let created: boolean;
    let organizationId: string | undefined;

    if (accountType === "business") {
      /*
       * Flujo B2B: delega toda la creación estructural en la RPC
       * create_workspace_onboarding_atomic. La promoción FIRST_99_2026
       * se ejecuta dentro de la RPC como operación no bloqueante: su
       * fallo no revierte el onboarding esencial.
       */
      const {
        data: result,
        error: rpcError,
      } = await supabase.rpc(
        "create_workspace_onboarding_atomic",
        {
          p_user_id: user.id,
          p_email: user.email,
          p_organization_name: user.user_metadata?.organization_name ?? null,
          p_organization_id: null,
        }
      );

      if (rpcError) {
        throw rpcError;
      }

      if (!result || result.length === 0 || !result[0].workspace_id) {
        return NextResponse.json(
          {
            error: "NO_WORKSPACE_RETURNED",
          },
          {
            status: 500,
          },
        );
      }

      workspaceId = result[0].workspace_id;
      created = result[0].created;

    } else {
      /*
       * Flujo B2C: delega toda la creación estructural en la RPC
       * create_workspace_onboarding_b2c_atomic. La promoción FIRST_99_2026
       * se ejecuta dentro de la RPC como operación no bloqueante.
       */
      const timezone =
        Intl.DateTimeFormat().resolvedOptions().timeZone;

      if (!timezone || timezone.trim() === "") {
        return NextResponse.json(
          {
            error: "PERSONAL_ACCOUNT_TIMEZONE_REQUIRED",
          },
          {
            status: 400,
          },
        );
      }

      const {
        data: result,
        error: rpcError,
      } = await supabase.rpc(
        "create_workspace_onboarding_b2c_atomic",
        {
          p_user_id: user.id,
          p_email: user.email,
          p_timezone: timezone,
          p_organization_name: user.user_metadata?.organization_name ?? null,
        }
      );

      if (rpcError) {
        throw rpcError;
      }

      if (!result || result.length === 0 || !result[0].workspace_id) {
        return NextResponse.json(
          {
            error: "NO_WORKSPACE_RETURNED",
          },
          {
            status: 500,
          },
        );
      }

      workspaceId = result[0].workspace_id;
      created = result[0].created;
      organizationId = result[0].organization_id;

    }

    /*
     * La promoción ya se intentó dentro de la RPC (no bloqueante).
     * Consultar user_promotion_eligibility para informar al cliente
     * si la promoción se concedió o quedó pendiente.
     */
    const promotion =
      await getPromotionStatus(supabase, user.id);

    return NextResponse.json(
      {
        created,
        workspaceId,
        ...(organizationId ? { organizationId } : {}),
        promotion,
      },
      {
        status: 200,
      },
    );

  } catch (error) {

    console.error(
      "ONBOARDING ERROR",
      error
    );

    return NextResponse.json(
      {
        error: "Onboarding failed",
      },
      {
        status: 500,
      },
    );

  }

}

export async function PATCH(
  req: Request
) {
  try {

    const body =
      await req.json();

    const {
      workspaceId: bodyWorkspaceId,
    } = body;

    const context =
      await getServerContext(bodyWorkspaceId);

    const {
      workspaceId,
      userId,
    } = context;

    /*
     * WorkspaceOnboardingService se importa de forma diferida
     * para evitar dependencias cíclicas.
     */

    const {
      WorkspaceOnboardingService,
    } = await import(
      "@/core/workspace/services/workspace-onboarding-status.service"
    );

    await WorkspaceOnboardingService.complete(
      workspaceId,
      userId,
    );

    return NextResponse.json(
      {
        completed: true,
      },
      {
        status: 200,
      },
    );

  } catch (error) {

    const errorMessage =
      error instanceof Error
        ? error.message
        : "Onboarding failed";

    console.error(
      "ONBOARDING COMPLETE ERROR",
      errorMessage
    );

    if (
      error instanceof Error &&
      error.message === "UNAUTHENTICATED"
    ) {

      return NextResponse.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
        },
      );

    }

    return NextResponse.json(
      {
        error: errorMessage,
      },
      {
        status: 500,
      },
    );

  }
}
