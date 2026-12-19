import { NextResponse } from "next/server";

import {
  createOrganization,
  createWorkspace,
} from "@/core/tenant/services/tenant.service";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import { getUser } from "@/core/auth/server/get-user";

export async function POST(req: Request) {

  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { error: "UNAUTHENTICATED" },
      { status: 401 }
    );
  }

  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>> | null =
    null;
  let name: string | undefined;
  let slug: string | undefined;

  try {

    const body = await req.json();

    name = body.name;
    slug = body.slug;

    if (!name) {
      return NextResponse.json(
        { error: "ORG_NAME_REQUIRED" },
        { status: 400 }
      );
    }

    supabase = await createSupabaseServerClient();

    /*
     * Idempotencia: si ya existe una organización con este slug
     * y este propietario, devolverla en lugar de crear duplicados.
     * La restricción UNIQUE(slug) en la tabla organizations protege
     * contra conflictos de concurrencia entre distintos propietarios.
     */
    const {
      data: existingOrg,
      error: existingOrgError,
    } =
      await supabase
        .from("organizations")
        .select("id")
        .eq("slug", slug)
        .eq("owner_user_id", user.id)
        .maybeSingle();

    if (existingOrgError) {
      throw existingOrgError;
    }

    if (existingOrg) {
      /*
       * La organización ya existe para este propietario.
       * Verificar y recuperar billing/onboarding del workspace existente.
       */
      const {
        data: existingWorkspace,
        error: existingWorkspaceError,
      } =
        await supabase
          .from("workspaces")
          .select("id")
          .eq("organization_id", existingOrg.id)
          .eq("tenant_type", "b2b")
          .maybeSingle();

      if (existingWorkspaceError) {
        throw existingWorkspaceError;
      }

      if (!existingWorkspace) {
        throw new Error("WORKSPACE_NOT_FOUND_FOR_ORGANIZATION");
      }

      /*
       * Intentar crear billing (idempotente vía ON CONFLICT DO NOTHING en RPC).
       */
      const {
        error: billingError,
      } =
        await supabase
          .rpc("initialize_workspace_billing", {
            p_workspace_id: existingWorkspace.id,
          });

      if (billingError) {
        throw billingError;
      }

      /*
       * Intentar crear onboarding (idempotente vía UNIQUE + 23505 check).
       */
      const {
        error: onboardingError,
      } =
        await supabase
          .from("workspace_onboarding")
          .insert({
            workspace_id: existingWorkspace.id,
            step: "created",
            completed: false,
          });

      if (onboardingError) {
        if (onboardingError.code === "23505") {
          const {
            data: existingOnboarding,
            error: checkError,
          } =
            await supabase
              .from("workspace_onboarding")
              .select("workspace_id")
              .eq("workspace_id", existingWorkspace.id)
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
        organization: { id: existingOrg.id },
        workspace: existingWorkspace,
      });
    }

    const organization =
      await createOrganization({
        name,
        slug,
        ownerUserId: user.id,
      });

    const workspace =
      await createWorkspace({
        name,
        slug,
        tenantType: "b2b",
        organizationId: organization.id,
        ownerUserId: user.id,
      });

    /*
     * Billing inicial Free para el workspace B2B.
     * Se invoca mediante la RPC SECURITY DEFINER que valida
     * auth.uid() y membresía owner/admin.
     */

    const {
      error: billingError,
    } =
      await supabase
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
      await supabase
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
          await supabase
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
      organization,
      workspace,
    });

  } catch (error) {

    // Asegurar instancia de supabase disponible en el catch
    if (!supabase) {
      supabase = await createSupabaseServerClient();
    }

    /*
     * Conflicto de unicidad en organización (slug único).
     * Si otra petición creó la organización con este slug y
     * este propietario, recuperamos el flujo.
     */
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "23505"
    ) {
      const {
        data: existingOrg,
        error: existingOrgError,
      } =
        await supabase
          .from("organizations")
          .select("id")
          .eq("slug", slug)
          .eq("owner_user_id", user.id)
          .maybeSingle();

      if (existingOrgError) {
        throw existingOrgError;
      }

      if (!existingOrg) {
        /*
         * El slug pertenece a otro propietario o el error
         * no es de nuestra organización. No devolvemos datos ajenos.
         */
        throw new Error(
          "ORGANIZATION_CONFLICT_UNKNOWN",
        );
      }

      /*
       * La organización ya existe para este propietario.
       * Verificar y recuperar billing/onboarding del workspace existente.
       */
      const {
        data: existingWorkspace,
        error: existingWorkspaceError,
      } =
        await supabase
          .from("workspaces")
          .select("id")
          .eq("organization_id", existingOrg.id)
          .eq("tenant_type", "b2b")
          .maybeSingle();

      if (existingWorkspaceError) {
        throw existingWorkspaceError;
      }

      if (!existingWorkspace) {
        throw new Error("WORKSPACE_NOT_FOUND_FOR_ORGANIZATION");
      }

      /*
       * Intentar crear billing (idempotente vía ON CONFLICT DO NOTHING en RPC).
       */
      const {
        error: billingError,
      } =
        await supabase
          .rpc("initialize_workspace_billing", {
            p_workspace_id: existingWorkspace.id,
          });

      if (billingError) {
        throw billingError;
      }

      /*
       * Intentar crear onboarding (idempotente vía UNIQUE + 23505 check).
       */
      const {
        error: onboardingError,
      } =
        await supabase
          .from("workspace_onboarding")
          .insert({
            workspace_id: existingWorkspace.id,
            step: "created",
            completed: false,
          });

      if (onboardingError) {
        if (onboardingError.code === "23505") {
          const {
            data: existingOnboarding,
            error: checkError,
          } =
            await supabase
              .from("workspace_onboarding")
              .select("workspace_id")
              .eq("workspace_id", existingWorkspace.id)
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
        organization: { id: existingOrg.id },
        workspace: existingWorkspace,
      });
    }

    console.error(
      "CREATE ORGANIZATION ERROR:",
      error
    );

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Failed to create organization",
      },
      {
        status: 500,
      }
    );
  }
}