/**
 * Proveedor de pago PAYCOMET (Banco Sabadell TPV Virtual).
 *
 * ESTADO: Preparación técnica únicamente. No existe contrato ni credenciales.
 * No se implementa integración real con PAYCOMET hasta que el banco facilite:
 *   - API Key
 *   - Merchant Code (Código de Comercio)
 *   - Terminal ID
 *   - Webhook Secret / Clave de firma de notificaciones
 *   - URLs de respuesta (ok/ko) y notificación
 *
 * Diseño previsto (pendiente de validación con documentación oficial de PAYCOMET):
 *   - Redirección al TPV Virtual de PAYCOMET (nunca se recogen tarjetas directamente).
 *   - Notificaciones de servidor a servidor (webhooks) con firma de validación.
 *   - Idempotencia mediante claim/complete/fail (mismo patrón que Stripe).
 *
 * Todos los métodos lanzan PAYCOMET_NOT_CONFIGURED hasta que se configuren
 * las credenciales. Esto mantiene el sistema listo pero sin efectos reales.
 */

import {
  PaymentProvider,
  PaymentProviderName,
  CreateCheckoutSessionInput,
  CreateCheckoutSessionResult,
  ParsedWebhookEvent,
} from "../payment-provider.factory";

const REQUIRED_ENV_VARS = [
  "PAYCOMET_API_KEY",
  "PAYCOMET_MERCHANT_CODE",
  "PAYCOMET_TERMINAL_ID",
  "PAYCOMET_WEBHOOK_SECRET",
  "PAYCOMET_BASE_URL",
] as const;

export class PaycometPaymentProvider implements PaymentProvider {
  readonly name: PaymentProviderName = "paycomet";

  private readonly config: {
    apiKey: string | undefined;
    merchantCode: string | undefined;
    terminalId: string | undefined;
    webhookSecret: string | undefined;
    baseUrl: string | undefined;
  };

  constructor() {
    this.config = {
      apiKey: process.env.PAYCOMET_API_KEY,
      merchantCode: process.env.PAYCOMET_MERCHANT_CODE,
      terminalId: process.env.PAYCOMET_TERMINAL_ID,
      webhookSecret: process.env.PAYCOMET_WEBHOOK_SECRET,
      baseUrl: process.env.PAYCOMET_BASE_URL,
    };
  }

  isConfigured(): boolean {
    return REQUIRED_ENV_VARS.every(
      (key) => Boolean(this.config[key as keyof typeof this.config])
    );
  }

  async createCheckoutSession(
    _input: CreateCheckoutSessionInput
  ): Promise<CreateCheckoutSessionResult> {
    if (!this.isConfigured()) {
      throw new Error("PAYCOMET_NOT_CONFIGURED");
    }

    // Pendiente de implementar cuando se disponga de la documentación oficial
    // de PAYCOMET y las credenciales del comercio.
    throw new Error("PAYCOMET_INTEGRATION_PENDING");
  }

  async verifyWebhookSignature(
    _body: string,
    _signature: string | null
  ): Promise<boolean> {
    if (!this.isConfigured()) {
      return false;
    }

    // Pendiente de implementar: PAYCOMET utiliza su propio mecanismo de firma
    // para notificaciones. No se asume ningún formato específico hasta contar
    // con la documentación oficial.
    return false;
  }

  async parseWebhookEvent(
    _body: string,
    _signature: string | null
  ): Promise<ParsedWebhookEvent> {
    if (!this.isConfigured()) {
      throw new Error("PAYCOMET_NOT_CONFIGURED");
    }

    throw new Error("PAYCOMET_INTEGRATION_PENDING");
  }
}
