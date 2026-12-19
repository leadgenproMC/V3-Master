import {
  CREDIT_PACKS,
  type CreditPack,
} from "./credit-pack.catalog";

import {
  getActivePaymentProvider,
} from "@/core/billing/providers/payment-provider.factory";
import { PaymentMethodType } from "@/core/billing/payment-provider";

export async function createCreditPackCheckoutSession(
  workspaceId: string,
  userId: string,
  creditPackId: string,
  paymentMethodTypes: PaymentMethodType[] = ["card"],
) {
  const pack = CREDIT_PACKS[creditPackId];

  if (!pack) {
    throw new Error("CREDIT_PACK_NOT_FOUND");
  }

  const provider = getActivePaymentProvider();

  if (!provider.isConfigured()) {
    throw new Error("PAYMENT_PROVIDER_NOT_CONFIGURED");
  }

  const result = await provider.createCheckoutSession({
    workspaceId,
    userId,
    creditPackId,
    paymentMethodTypes,
  });

  return result.checkoutUrl;
}

export { CREDIT_PACKS };
export type { CreditPack };
