/**
 * Proveedor "none" — sin proveedor de pago activo.
 *
 * Se utiliza cuando no hay ningún proveedor contratado ni configurado.
 * Todas las operaciones lanzan PAYMENT_PROVIDER_NOT_CONFIGURED.
 * Mantiene el checkout disponible en modo pruebas pero sin efectos reales.
 */

import {
  PaymentProvider,
  PaymentProviderName,
  CreateCheckoutSessionInput,
  CreateCheckoutSessionResult,
  ParsedWebhookEvent,
} from "../payment-provider.factory";

export class NonePaymentProvider implements PaymentProvider {
  readonly name: PaymentProviderName = "none";

  isConfigured(): boolean {
    return true;
  }

  async createCheckoutSession(
    _input: CreateCheckoutSessionInput
  ): Promise<CreateCheckoutSessionResult> {
    throw new Error(
      "PAYMENT_PROVIDER_NOT_CONFIGURED"
    );
  }

  async verifyWebhookSignature(
    _body: string,
    _signature: string | null
  ): Promise<boolean> {
    return false;
  }

  async parseWebhookEvent(
    _body: string,
    _signature: string | null
  ): Promise<ParsedWebhookEvent> {
    throw new Error(
      "PAYMENT_PROVIDER_NOT_CONFIGURED"
    );
  }
}
