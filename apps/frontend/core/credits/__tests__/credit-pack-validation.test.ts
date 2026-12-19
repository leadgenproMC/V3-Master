// ============================================================
// Pruebas de unidad — core/billing/services/credit-pack-validation.ts
// Importa el módulo real de producción. No conecta a Supabase.
// ============================================================

import { describe, it, expect } from "vitest";

import {
  validateCreditPack,
  creditsToGrantIsValid,
} from "../../billing/services/credit-pack-validation.ts";

import {
  CREDIT_PACKS,
} from "../../billing/services/credit-pack.catalog.ts";

// ============================================================
// Pruebas de unidad — Integridad de packs de créditos
// ============================================================

describe("validateCreditPack — validación contra catálogo interno", () => {

  it("rechaza pack con amount modificado (manipulación de metadata.credits)", () => {
    const result = validateCreditPack(
      "pack-50",
      9999, // amount modificado (debería ser 4999 centavos)
      "EUR",
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe("AMOUNT_MISMATCH");
  });

  it("rechaza pack con moneda incorrecta", () => {
    const result = validateCreditPack(
      "pack-50",
      4999,
      "USD", // debería ser EUR
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe("CURRENCY_MISMATCH");
  });

  it("rechaza pack_id inexistente", () => {
    const result = validateCreditPack(
      "pack-999",
      4999,
      "EUR",
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe("CREDIT_PACK_NOT_FOUND");
  });

  it("acepta pack-50 con amount y moneda correctos", () => {
    const result = validateCreditPack(
      "pack-50",
      4999,
      "EUR",
    );

    expect(result.valid).toBe(true);
    expect(result.credits).toBe(50);
    expect(result.error).toBeUndefined();
  });

  it("acepta pack-100 con amount y moneda correctos", () => {
    const result = validateCreditPack(
      "pack-100",
      8999,
      "EUR",
    );

    expect(result.valid).toBe(true);
    expect(result.credits).toBe(100);
    expect(result.error).toBeUndefined();
  });

  it("acepta pack-250 con amount y moneda correctos", () => {
    const result = validateCreditPack(
      "pack-250",
      19999,
      "EUR",
    );

    expect(result.valid).toBe(true);
    expect(result.credits).toBe(250);
    expect(result.error).toBeUndefined();
  });

  it("rechaza creditPackId undefined", () => {
    const result = validateCreditPack(
      undefined,
      undefined,
      undefined,
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe("CREDIT_PACK_NOT_FOUND");
  });
});

// ============================================================
// Pruebas de unidad — Catálogo de packs de créditos
// ============================================================

describe("Catálogo de packs de créditos (módulo real)", () => {

  it("pack-50 tiene 50 créditos y precio 49.99 EUR", () => {
    const pack = CREDIT_PACKS["pack-50"];
    expect(pack.name).toBe("Starter Credits");
    expect(pack.credits).toBe(50);
    expect(pack.price).toBe(49.99);
    expect(pack.currency).toBe("EUR");
    expect(pack.available).toBe(true);
  });

  it("pack-100 tiene 100 créditos y precio 89.99 EUR", () => {
    const pack = CREDIT_PACKS["pack-100"];
    expect(pack.name).toBe("Business Credits");
    expect(pack.credits).toBe(100);
    expect(pack.price).toBe(89.99);
    expect(pack.currency).toBe("EUR");
    expect(pack.available).toBe(true);
  });

  it("pack-250 tiene 250 créditos y precio 199.99 EUR", () => {
    const pack = CREDIT_PACKS["pack-250"];
    expect(pack.name).toBe("Enterprise Credits");
    expect(pack.credits).toBe(250);
    expect(pack.price).toBe(199.99);
    expect(pack.currency).toBe("EUR");
    expect(pack.available).toBe(true);
  });

  it("catálogo tiene exactamente 3 packs", () => {
    const keys = Object.keys(CREDIT_PACKS);
    expect(keys.length).toBe(3);
    expect(keys).toContain("pack-50");
    expect(keys).toContain("pack-100");
    expect(keys).toContain("pack-250");
  });
});

// ============================================================
// Pruebas de unidad — creditsToGrantIsValid validación estricta
// ============================================================

describe("creditsToGrantIsValid — validación estricta de metadatos de pack", () => {

  it("acepta pack-50 con amount y moneda correctos", () => {
    const result = creditsToGrantIsValid("pack-50", 4999, "EUR");
    expect(result).toBe(true);
  });

  it("acepta pack-100 con amount y moneda correctos", () => {
    const result = creditsToGrantIsValid("pack-100", 8999, "EUR");
    expect(result).toBe(true);
  });

  it("acepta pack-250 con amount y moneda correctos", () => {
    const result = creditsToGrantIsValid("pack-250", 19999, "EUR");
    expect(result).toBe(true);
  });

  it("rechaza creditPackId undefined", () => {
    const result = creditsToGrantIsValid(undefined, 4999, "EUR");
    expect(result).toBe(false);
  });

  it("rechaza creditPackId inexistente", () => {
    const result = creditsToGrantIsValid("pack-999", 4999, "EUR");
    expect(result).toBe(false);
  });

  it("rechaza amountCents undefined", () => {
    const result = creditsToGrantIsValid("pack-50", undefined, "EUR");
    expect(result).toBe(false);
  });

  it("rechaza amountCents cero", () => {
    const result = creditsToGrantIsValid("pack-50", 0, "EUR");
    expect(result).toBe(false);
  });

  it("rechaza amountCents negativo", () => {
    const result = creditsToGrantIsValid("pack-50", -100, "EUR");
    expect(result).toBe(false);
  });

  it("rechaza amountCents no entero", () => {
    const result = creditsToGrantIsValid("pack-50", 4999.5, "EUR");
    expect(result).toBe(false);
  });

  it("rechaza currency undefined", () => {
    const result = creditsToGrantIsValid("pack-50", 4999, undefined);
    expect(result).toBe(false);
  });

  it("rechaza currency incorrecta", () => {
    const result = creditsToGrantIsValid("pack-50", 4999, "USD");
    expect(result).toBe(false);
  });

  it("rechaza currency vacía", () => {
    const result = creditsToGrantIsValid("pack-50", 4999, "");
    expect(result).toBe(false);
  });

  it("acepta importes con formato válido aunque no coincidan (validación completa es validateCreditPack)", () => {
    const result = creditsToGrantIsValid("pack-50", 9999, "EUR");
    expect(result).toBe(true);
  });

  it("acepta moneda EUR en mayúsculas", () => {
    const result = creditsToGrantIsValid("pack-50", 4999, "EUR");
    expect(result).toBe(true);
  });
});

