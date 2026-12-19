import type {
  GeneratedLeadDTO,
} from "../dto/generated-lead.dto";

export interface GenerateLeadsRequest {
  niche: string;
  location: string;
  quantity: number;
  idempotencyKey?: string;
}

export interface GenerateLeadsResponse {
  ok: boolean;
  total: number;
  leads: GeneratedLeadDTO[];
}

export interface GenerateLeadsError extends Error {
  isNetworkError?: boolean;
  isRetryable?: boolean;
  isUncertain?: boolean;
  status?: number;
  code?: string;
}

/**
 * Clasifica un error HTTP según la especificación de etapa 5T:
 *
 * UNCERTAIN (conservar UUID y parámetros):
 *   - Errores de red, desconexiones, Failed to fetch
 *   - Timeout, AbortError, cancelación cuyo resultado del servidor no pueda descartarse
 *   - HTTP 5xx (500, 502, 503, 504)
 *   - Cualquier respuesta cuyo resultado de débito no pueda determinarse con certeza
 *
 * RETRYABLE (conservar UUID y parámetros):
 *   - HTTP 429
 *   - Cualquier respuesta explícitamente identificada como temporal y potencialmente posterior a un débito
 *
 * FAILED (liberar UUID únicamente cuando esté demostrado que no hubo débito):
 *   - Errores 4xx cuya validación y rechazo ocurran antes de ejecutar el prepayment
 *   - No clasificar automáticamente todos los 4xx como definitivos
 *   - Si no se puede demostrar que el error ocurrió antes del débito, clasificarlo como UNCERTAIN
 *
 * SUCCEEDED:
 *   - Solo ante una respuesta de éxito confirmada
 */
export async function generateLeads(
  payload: GenerateLeadsRequest
): Promise<GenerateLeadsResponse> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (payload.idempotencyKey) {
    headers["Idempotency-Key"] = payload.idempotencyKey;
  }

  const response = await fetch(
    "/api/leads/create",
    {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    const error: GenerateLeadsError = new Error(
      data.error ??
      "FAILED_TO_GENERATE_LEADS"
    );
    error.status = response.status;
    error.code = data.error;

    // OPERATION_ALREADY_SETTLED: operación ya cerrada de forma terminal.
    // No es incierta (el resultado es conocido) ni retryable (reintentar no cambia nada).
    // Permite liberar la UUID y iniciar una nueva acción deliberada.
    if (error.code === "OPERATION_ALREADY_SETTLED" || error.code === "OPERATION_ALREADY_REFUNDED") {
      error.isUncertain = false;
      error.isRetryable = false;
    } else if (response.status === 429) {
      // RETRYABLE: temporal, conservar UUID y parámetros
      error.isRetryable = true;
      error.isUncertain = true;
    } else if (response.status >= 500 && response.status < 600) {
      // UNCERTAIN: 5xx - resultado del débito indeterminado, conservar UUID
      error.isUncertain = true;
    } else if (response.status >= 400 && response.status < 500) {
      // 4xx: solo clasificar como FAILED si se puede demostrar que ocurrió ANTES del débito.
      // Sin evidencia concreta de que el rechazo es previo al débito, conservar UUID (UNCERTAIN).
      error.isUncertain = true;
    } else {
      // Cualquier otro error no-OK: tratar como incierto por defecto
      error.isUncertain = true;
    }

    throw error;
  }

  return data;
}
