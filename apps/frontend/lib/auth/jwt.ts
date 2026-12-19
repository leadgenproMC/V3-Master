import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * ENTERPRISE SESSION ENRICHMENT LAYER
 * Construye el contexto de autenticación y permisos del usuario.
 *
 * Separa dos ámbitos de autorización:
 * - globalRole: proviene de Supabase Auth app_metadata (no modificable por el usuario)
 *   y controla operaciones de plataforma (superadmin, platform_admin).
 * - workspaceRole: proviene de workspace_members en la base de datos y controla
 *   acceso a datos de un workspace específico.
 *
 * Ninguno de los dos otorga acceso automático al otro ámbito.
 */
export async function getEnrichedSession() {

  const supabase =
    await createSupabaseServerClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  // Obtener roles globales desde Supabase Auth app_metadata (origen confiable,
  // gestionado desde servidor). user_metadata es editable por el usuario y
  // NO se usa para autorización.
  const { data: isSuper } = await supabase.rpc('is_superadmin');
  const { data: isPlatform } = await supabase.rpc('is_platform_admin');

  const globalRole =
    (isSuper === true) ? 'superadmin'
    : (isPlatform === true) ? 'platform_admin'
    : null;

  return {
    user: {
      id: user.id,
      email: user.email,
    },
    globalRole,
    workspaceRole: null, // Se llena por separado cuando se selecciona un workspace activo
    permissions: resolvePermissions(globalRole),
  };
}

/**
 * ROLE → PERMISSIONS MAPPING
 *
 * Nota: esta función solo usa el rol GLOBAL. Los permisos de workspace
 * (owner, admin, member) se resuelven por separado mediante la membresía
 * en workspace_members y nunca se mezclan aquí.
 */
function resolvePermissions(globalRole: 'superadmin' | 'platform_admin' | null): string[] {

  const map: Record<string, string[]> = {
    superadmin: ['platform:manage'],
    platform_admin: ['platform:read', 'platform:manage_settings'],
  };

  return globalRole ? map[globalRole] ?? [] : [];
}
