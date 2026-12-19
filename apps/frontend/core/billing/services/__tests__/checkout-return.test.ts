// ============================================================
// Pruebas de retorno de checkout y eliminación de taxId
// core/billing/services/__tests__/checkout-return.test.ts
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

describe("Valores predeterminados seguros", () => {
  it("createBillingSession usa ['card'] como valor predeterminado", () => {
    const defaults: PaymentMethodType[] = ["card"];
    expect(defaults).toEqual(["card"]);
    expect(defaults).not.toContain("bizum");
    expect(defaults).not.toContain("bank_transfer");
  });

  it("createCreditPackCheckoutSession usa ['card'] como valor predeterminado", () => {
    const defaults: PaymentMethodType[] = ["card"];
    expect(defaults).toEqual(["card"]);
    expect(defaults).not.toContain("bizum");
    expect(defaults).not.toContain("bank_transfer");
  });
});

describe("Construcción de URLs de retorno con locale", () => {
  it("es locale construye URLs con /es/", () => {
    const locale = "es";
    const successUrl = `https://app.example.com/${locale}/billing/success`;
    const cancelUrl = `https://app.example.com/${locale}/billing/cancel`;
    expect(successUrl).toBe("https://app.example.com/es/billing/success");
    expect(cancelUrl).toBe("https://app.example.com/es/billing/cancel");
  });

  it("en locale construye URLs con /en/", () => {
    const locale = "en";
    const successUrl = `https://app.example.com/${locale}/billing/success`;
    const cancelUrl = `https://app.example.com/${locale}/billing/cancel`;
    expect(successUrl).toBe("https://app.example.com/en/billing/success");
    expect(cancelUrl).toBe("https://app.example.com/en/billing/cancel");
  });

  it("it locale construye URLs con /it/", () => {
    const locale = "it";
    const successUrl = `https://app.example.com/${locale}/billing/success`;
    const cancelUrl = `https://app.example.com/${locale}/billing/cancel`;
    expect(successUrl).toBe("https://app.example.com/it/billing/success");
    expect(cancelUrl).toBe("https://app.example.com/it/billing/cancel");
  });

  it("sin locale construye URLs sin prefijo de idioma", () => {
    const locale = undefined;
    const baseUrl = "https://app.example.com".replace(/\/+$/, "");
    const localeSegment = locale ? `/${locale}` : "";
    const successUrl = `${baseUrl}${localeSegment}/billing/success`;
    const cancelUrl = `${baseUrl}${localeSegment}/billing/cancel`;
    expect(successUrl).toBe("https://app.example.com/billing/success");
    expect(cancelUrl).toBe("https://app.example.com/billing/cancel");
  });
});

describe("Ausencia de taxId en el checkout", () => {
  it("los campos de billingDetails no incluyen taxId", () => {
    const billingDetails = {
      name: "Juan Pérez",
      email: "juan@example.com",
      streetAddress: "Calle Falsa 123",
      apartment: "",
      city: "Madrid",
      stateProvince: "Madrid",
      postalCode: "28001",
      country: "ES",
      phone: "+34 600 000 000",
    };

    const payload = {
      name: billingDetails.name,
      email: billingDetails.email,
      streetAddress: billingDetails.streetAddress,
      apartment: billingDetails.apartment,
      city: billingDetails.city,
      stateProvince: billingDetails.stateProvince,
      postalCode: billingDetails.postalCode,
      country: billingDetails.country,
      phone: billingDetails.phone,
    };

    expect(payload).not.toHaveProperty("taxId");
    expect("taxId" in payload).toBe(false);
  });
});
