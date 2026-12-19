import {
  createSupabaseServerClient,
  type ServerSupabaseClient,
} from "@/lib/supabase/server";

interface CreateWorkspaceInput {
  userId: string;
  email: string;
  organizationName?: string;
  organizationId?: string;
}

export async function createWorkspaceForUser(
  input: CreateWorkspaceInput,
  supabase?: ServerSupabaseClient
) {
  const sb = supabase ?? (await createSupabaseServerClient());

  const { userId, email } = input;

  /*
   * Verificar que el usuario existe en Supabase Auth
   */
  const { data: authUser, error: authUserError } =
    await sb.auth.getUser();

  if (authUserError || !authUser.user) {
    console.error("AUTH_USER_NOT_FOUND");
    throw new Error("AUTH_USER_NOT_FOUND");
  }

  /*
   * Verificar que el usuario autenticado es el mismo que solicita la creación
   */
  if (authUser.user.id !== userId) {
    throw new Error("UNAUTHORIZED_USER");
  }

  console.log("CREATE WORKSPACE START");

  /*
   * Llamar a la RPC atómica de onboarding.
   * Una única transacción PostgreSQL cubre:
   *   - Verificación de workspace existente (idempotente)
   *   - Creación del workspace
   *   - Creación de la membresía owner
   *   - Inicialización de workspace_credits
   *   - Inicialización del billing
   *   - Concesión de créditos iniciales personales (70)
   *   - Concesión de créditos iniciales de workspace (70)
   *   - Concesión de créditos diarios (3)
   *   - Registro de onboarding
   *   - Asignación de promoción FIRST_99_2026 (si aplica)
   *
   * Si cualquiera falla, se revierte todo (ROLLBACK automático).
   */
  const { data: atomicResult, error: atomicError } =
    await sb.rpc("create_workspace_onboarding_atomic", {
      p_user_id: userId,
      p_email: email,
      p_organization_name: input.organizationName ?? null,
      p_organization_id: input.organizationId ?? null,
    });

  if (atomicError) {
    console.error("ATOMIC_ONBOARDING_ERROR");
    throw atomicError;
  }

  const workspaceId = atomicResult.workspace_id;
  const created = atomicResult.created;

  console.log(
    "ATOMIC ONBOARDING COMPLETADO",
    "workspaceId=" + workspaceId,
    "created=" + created
  );

  return {
    created,
    workspaceId,
  };
}
