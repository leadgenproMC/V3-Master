/**
 * Capa de abstracción de proveedor de pagos.
 *
 * Define el contrato que debe cumplir cualquier proveedor de pagos
 * integrado en LeadGenPro V3 (Stripe, PAYCOMET, etc.).
 *
 * Reglas de diseño:
 * - Un único punto de entrada para crear sesiones de checkout.
 * - Un único punto de entrada para procesar webhooks.
 * - La concesión de créditos y activación de suscripciones se realiza
 *   siempre a través de las mismas funciones RPC (autoridad única).
 * - Nunca se recogen ni almacenan datos de tarjeta directamente.
 * - El proveedor activo se selecciona por variable de entorno.
 */

export type PaymentProviderName = "stripe" | "paycomet" | "none";

export type PaymentInterval = "month" | "quarter" | "year";

export type PaymentPlan = "pro" | "premium";

export type PaymentMethodType = "card";

export interface CreateCheckoutSessionInput {
  workspaceId: string;
  userId: string;
  plan?: PaymentPlan;
  interval?: PaymentInterval;
  creditPackId?: string;
  operationId?: string;
  paymentMethodTypes?: PaymentMethodType[];
  locale?: string;
}

export interface CreateCheckoutSessionResult {
  checkoutUrl: string;
  provider: PaymentProviderName;
  sessionId?: string;
}

export interface ParsedWebhookEvent {
  eventId: string;
  eventType: string;
  workspaceId: string;
  userId?: string;
  creditPackId?: string;
  creditsToGrant?: number;
  isSubscription: boolean;
  paymentConfirmed: boolean;
  raw: unknown;
}

export interface PaymentProvider {
  readonly name: PaymentProviderName;

  /**
   * Indica si el proveedor está configurado y listo para usarse.
   * Debe devolver false cuando faltan credenciales o claves.
   */
  isConfigured(): boolean;

  /**
   * Crea una sesión de checkout (suscripción o pago único de pack).
   * Nunca expone datos de tarjeta; el proveedor gestiona su propio TPV.
   */
  createCheckoutSession(
    input: CreateCheckoutSessionInput
  ): Promise<CreateCheckoutSessionResult>;

  /**
   * Verifica la firma del webhook entrante.
   * Cada proveedor implementa su propio algoritmo de firma.
   */
  verifyWebhookSignature(
    body: string,
    signature: string | null
  ): Promise<boolean>;

  /**
   * Parsea el cuerpo del webhook a un evento normalizado.
   * Lanza error si el evento no es reconocible o falta información mínima.
   */
  parseWebhookEvent(
    body: string,
    signature: string | null
  ): Promise<ParsedWebhookEvent>;
}
