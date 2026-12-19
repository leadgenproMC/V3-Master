import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  createPersonalAccount,
  createWorkspace,
} from "@/core/tenant/services/tenant.service";

import { getUser } from "@/core/auth/server/get-user";

export async function POST(req: Request) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED" },
        { status: 401 }
      );
    }

    const body = await req.json();

    const {
      displayName,
    } = body;

    let personalAccount;

    try {

      personalAccount =
        await createPersonalAccount({
          userId: user.id,
          displayName,
        });

    } catch (createError) {

      const errorCode =
        createError instanceof Error
          ? String(createError.message)
          : "";

      if (errorCode.includes("23505") || errorCode.includes("personal_accounts_user_id_key")) {

        const supabase = await createSupabaseServerClient();

        const {
          data: existing,
          error: fetchError,
        } = await supabase
          .from("personal_accounts")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (fetchError || !existing) {
          throw fetchError || createError;
        }

        personalAccount = existing;

        if (displayName && existing.display_name !== displayName) {

          const {
            data: updated,
            error: updateError,
          } = await supabase
            .from("personal_accounts")
            .update({ display_name: displayName })
            .eq("id", existing.id)
            .select()
            .single();

          if (updateError) {
            throw updateError;
          }

          personalAccount = updated;

        }

      } else {

        throw createError;

      }

    }

    /*
     * Comprobar si ya existe un workspace B2C para este usuario.
     * Relación: personal_accounts.user_id → auth.users.id
     *           workspaces.owner_id → auth.users.id
     * No existe columna personal_account_id en workspaces.
     * Se resuelve consultando workspaces por owner_id y tenant_type.
     */
    const supabaseBilling = await createSupabaseServerClient();

    const {
      data: existingWorkspaces,
      error: existingWorkspacesError,
    } =
      await supabaseBilling
        .from("workspaces")
        .select("id, name, slug, tenant_type, owner_id, created_at")
        .eq("owner_id", user.id)
        .eq("tenant_type", "b2c")
        .order("created_at", { ascending: true });

    if (existingWorkspacesError) {
      throw existingWorkspacesError;
    }

    let workspace;

    if (existingWorkspaces && existingWorkspaces.length > 0) {
      if (existingWorkspaces.length > 1) {
        /*
         * Múltiples workspaces B2C para el mismo usuario.
         * No se puede determinar inequívocamente cuál corresponde.
         * Fallar de forma segura en lugar de reutilizar arbitrariamente.
         */
        throw new Error(
          "MULTIPLE_PERSONAL_WORKSPACES_FOUND",
        );
      }

      workspace = existingWorkspaces[0];
    } else {
      workspace =
        await createWorkspace({
          name:
            displayName ||
            personalAccount.display_name ||
            `${user.email?.split("@")[0] ?? "Mi espacio"}`,
          slug: undefined,
          tenantType: "b2c",
          ownerUserId: user.id,
        });
    }

    /*
     * Billing inicial Free para el workspace B2C.
     * Se invoca mediante la RPC SECURITY DEFINER que valida
     * auth.uid() y membresía owner/admin.
     */

    const {
      error: billingError,
    } =
      await supabaseBilling
        .rpc("initialize_workspace_billing", {
          p_workspace_id: workspace.id,
        });

    if (billingError) {
      throw billingError;
    }

    /*
     * Registro de onboarding (idempotente).
     * Si existe violación de unicidad (23505), se verifica que
     * el registro ya existe y se trata como éxito.
     */

    const {
      error: onboardingError,
    } =
      await supabaseBilling
        .from("workspace_onboarding")
        .insert({
          workspace_id: workspace.id,
          step: "created",
          completed: false,
        });

    if (onboardingError) {
      if (onboardingError.code === "23505") {
        const {
          data: existingOnboarding,
          error: checkError,
        } =
          await supabaseBilling
            .from("workspace_onboarding")
            .select("workspace_id")
            .eq("workspace_id", workspace.id)
            .maybeSingle();

        if (checkError) {
          throw checkError;
        }

        if (!existingOnboarding) {
          throw new Error("ONBOARDING_CONFLICT_UNKNOWN");
        }
      } else {
        throw onboardingError;
      }
    }

    return NextResponse.json({
      personalAccount,
      workspace,
    });

  } catch (error) {

    console.error(
      "CREATE PERSONAL SPACE ERROR:",
      error
    );

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Failed to create personal space",
      },
      {
        status: 500,
      }
    );
  }
}
