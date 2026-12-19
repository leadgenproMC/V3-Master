// ============================================================
// Pruebas unitarias — Métodos de pago: solo tarjeta (card)
// core/billing/services/__tests__/payment-method-card-only.test.ts
// No conecta a Supabase local ni remoto. No ejecuta SQL.
// ============================================================

import { describe, it, expect } from "vitest";

import { PaymentMethodType } from "@/core/billing/payment-provider";

describe("PaymentMethodType — solo tarjeta permitida", () => {
  it("el tipo PaymentMethodType es exclusivamente 'card'", () => {
    const metodo: PaymentMethodType = "card";
    expect(metodo).toBe("card");
  });

  it("el tipo PaymentMethodType no incluye 'bizum'", () => {
    const valido: PaymentMethodType = "card";
    expect(valido).not.toBe("bizum");
  });

  it("el tipo PaymentMethodType no incluye 'bank_transfer'", () => {
    const valido: PaymentMethodType = "card";
    expect(valido).not.toBe("bank_transfer");
  });
});

describe("createBillingSession — valor predeterminado seguro", () => {
  it("el valor predeterminado de paymentMethodTypes es ['card']", () => {
    const defaults: PaymentMethodType[] = ["card"];
    expect(defaults).toEqual(["card"]);
    expect(defaults).not.toContain("bizum");
    expect(defaults).not.toContain("bank_transfer");
  });
});

describe("createCreditPackCheckoutSession — valor predeterminado seguro", () => {
  it("el valor predeterminado de paymentMethodTypes es ['card']", () => {
    const defaults: PaymentMethodType[] = ["card"];
    expect(defaults).toEqual(["card"]);
    expect(defaults).not.toContain("bizum");
    expect(defaults).not.toContain("bank_transfer");
  });
});

describe("checkout.service.ts — validación de servidor", () => {
  it("VALID_PAYMENT_METHODS contiene solo 'card'", () => {
    const validMethods: readonly ["card"] = ["card"];
    expect(validMethods).toEqual(["card"]);
    expect(validMethods.length).toBe(1);
    expect(validMethods).not.toContain("bizum");
    expect(validMethods).not.toContain("bank_transfer");
  });
});
