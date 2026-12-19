/**
 * Validación de cualificación de leads para cobro de créditos.
 *
 * Esta función es la única fuente de verdad para determinar qué
 * cualificaciones de lead son cobrables. Se utiliza en CreditService
 * y en cualquier otra capa que necesite validar cualificación antes
 * de consumir créditos.
 *
 * Reglas comerciales aprobadas:
 * - Solo 'Oportunidad' y 'Alta oportunidad' son cobrables.
 * - 'Por revisar', 'pending', 'Baja', null, undefined, vacío o
 *   cualquier otro valor NO son cobrables.
 */
const CUALIFICACIONES_COBRABLES = new Set(["Oportunidad", "Alta oportunidad"]);

/**
 * Verifica si una cualificación de lead es cobrable.
 *
 * @param qualification - Cualificación del lead (puede ser null o undefined)
 * @returns true si la cualificación es 'Oportunidad' o 'Alta oportunidad'
 */
export function validarCualificacionCobrable(
  qualification: string | null | undefined,
): boolean {
  if (!qualification) {
    return false;
  }
  const q = qualification.trim();
  return q !== "" && CUALIFICACIONES_COBRABLES.has(q);
}
