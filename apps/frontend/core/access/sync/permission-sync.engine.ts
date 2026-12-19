import { resolveWorkspacePermissions } from "@/core/rbac/services/rbac-billing.service";
import { getWorkspaceBillingStatus } from "@/core/billing/services/billing-status.service";

/**
 * Funciones de pago que nunca deben concederse desde una caché local
 * posiblemente obsoleta. Siempre se verifican contra la base de datos.
 */
const SENSITIVE_FEATURES = new Set(["billing.write", "ai.generate"]);

/**
 * Obtiene permisos sincronizados sin depender de una caché local como
 * autoridad para permisos sensibles.
 *
 * En entornos distribuidos (Netlify con múltiples instancias), un Map
 * en memoria no se invalidan entre instancias. Por tanto, nunca se usa
 * la caché local para conceder acceso a funcionalidades de pago.
 * Siempre se consulta la base de datos directamente.
 */
export async function getSyncedPermissions(
  workspaceId: string
) {
  const rbac =
    await resolveWorkspacePermissions(
      workspaceId
    );

  const billing =
    await getWorkspaceBillingStatus(
      workspaceId
    );

  const merged = {
    workspaceId,
    features: intersect(
      rbac.features,
      billing.allowedFeatures
    ),
    plan: billing.plan,
    timestamp: Date.now(),
  };

  return merged;
}


function intersect(
  a:string[],
  b:string[]
){
  return a.filter(
    x => b.includes(x)
  );
}
