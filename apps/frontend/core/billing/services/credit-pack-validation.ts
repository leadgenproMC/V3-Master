/**
 * Validación de packs de créditos para webhooks de pago.
 *
 * Todas las validaciones se basan en el catálogo interno (CREDIT_PACKS),
 * nunca en valores proporcionados por el cliente a través de metadata.
 */

import {
  CREDIT_PACKS,
  type CreditPack,
} from "./credit-pack.catalog.ts";

export interface CreditPackValidationResult {
  pack: CreditPack | null;
  credits: number;
  valid: boolean;
  error?: string;
}

/**
 * Valida que un pack de créditos coincida con el catálogo interno.
 * Nunca confia en session.metadata.credits como autoridad.
 *
 * @param creditPackId - ID del pack desde metadata de Stripe
 * @param amountCents - Importe en centavos desde metadata de Stripe
 * @param currency - Moneda desde metadata de Stripe
 */
export function validateCreditPack(
  creditPackId: string | undefined,
  amountCents: number | undefined,
  currency: string | undefined,
): CreditPackValidationResult {
  const pack = CREDIT_PACKS[creditPackId ?? ""];

  if (!pack) {
    return {
      pack: null,
      credits: 0,
      valid: false,
      error: "CREDIT_PACK_NOT_FOUND",
    };
  }

  // Validar moneda
  if (
    currency &&
    currency.toUpperCase() !== pack.currency.toUpperCase()
  ) {
    return {
      pack,
      credits: pack.credits,
      valid: false,
      error: "CURRENCY_MISMATCH",
    };
  }

  // Validar importe (centavos)
  const expectedAmountCents = Math.round(pack.price * 100);
  const receivedAmountCents = amountCents ?? 0;

  if (receivedAmountCents !== expectedAmountCents) {
    return {
      pack,
      credits: pack.credits,
      valid: false,
      error: "AMOUNT_MISMATCH",
    };
  }

  return {
    pack,
    credits: pack.credits,
    valid: true,
  };
}

/**
 * Validación preliminar rápida: ¿existe el pack y los metadatos no son
 * evidentemente contradictorios?
 * La validación completa se hace en validateCreditPack.
 *
 * Requisitos estrictos:
 * - creditPackId debe existir en el catálogo
 * - amountCents es obligatorio, numérico, entero y > 0
 * - currency es obligatoria y debe ser EUR
 */
export function creditsToGrantIsValid(
  creditPackId: string | undefined,
  amountCents: number | undefined,
  currency: string | undefined,
): boolean {
  if (!creditPackId) {
    return false;
  }

  const pack = CREDIT_PACKS[creditPackId];
  if (!pack) {
    return false;
  }

  if (amountCents === undefined || typeof amountCents !== "number" || !Number.isInteger(amountCents)) {
    return false;
  }

  if (amountCents <= 0) {
    return false;
  }

  if (!currency || typeof currency !== "string") {
    return false;
  }

  if (currency.toUpperCase() !== pack.currency.toUpperCase()) {
    return false;
  }

  return true;
}
