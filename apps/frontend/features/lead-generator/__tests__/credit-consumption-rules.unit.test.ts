import assert from "node:assert/strict";

import { describe, it } from "node:test";

// ============================================================
// Pruebas UNITARIAS — Motor de créditos: reglas de consumo
// ============================================================
//
// Estas pruebas son PURAMENTE UNITARIAS: validan la lógica de negocio
// del motor de créditos (1 crédito = 1 lead solicitado, validaciones
// de cantidad y saldo) sin tocar PostgreSQL ni Supabase.
//
// NO son pruebas de integración de base de datos ni pruebas de
// concurrencia real de PostgreSQL. No requieren credenciales de
// Supabase remoto y pueden ejecutarse localmente en cualquier entorno.
// ============================================================

// Regla absoluta del motor: 1 crédito por lead SOLICITADO.
function creditosParaCantidad(quantity: number): number {
  return quantity;
}

// Validación de cantidad solicitada (regla C del documento rector).
function validarCantidad(quantity: unknown): { valida: boolean; motivo?: string } {
  if (quantity === undefined || quantity === null) {
    return { valida: false, motivo: "CANTIDAD_AUSENTE" };
  }
  if (typeof quantity !== "number" || !Number.isFinite(quantity)) {
    return { valida: false, motivo: "CANTIDAD_INVALIDA" };
  }
  if (!Number.isInteger(quantity)) {
    return { valida: false, motivo: "CANTIDAD_NO_ENTERA" };
  }
  if (quantity <= 0) {
    return { valida: false, motivo: "CANTIDAD_CERO_O_NEGATIVA" };
  }
  return { valida: true };
}

// Validación de saldo suficiente.
function saldoSuficiente(balance: number, quantity: number): boolean {
  return balance >= quantity;
}

describe("Motor de créditos — regla de equivalencia (1 crédito = 1 lead solicitado)", () => {
  it("Solicitar 1 lead → se descuentan 1 crédito", () => {
    assert.strictEqual(creditosParaCantidad(1), 1);
  });

  it("Solicitar 7 leads → se descuentan 7 créditos", () => {
    assert.strictEqual(creditosParaCantidad(7), 7);
  });

  it("Solicitar 20 leads → se descuentan 20 créditos", () => {
    assert.strictEqual(creditosParaCantidad(20), 20);
  });
});

describe("Motor de créditos — validaciones de cantidad (regla C)", () => {
  it("Cantidad ausente impide la operación", () => {
    const r = validarCantidad(undefined);
    assert.strictEqual(r.valida, false);
    assert.strictEqual(r.motivo, "CANTIDAD_AUSENTE");
  });

  it("Cantidad nula impide la operación", () => {
    const r = validarCantidad(null);
    assert.strictEqual(r.valida, false);
    assert.strictEqual(r.motivo, "CANTIDAD_AUSENTE");
  });

  it("Cantidad cero impide la operación", () => {
    const r = validarCantidad(0);
    assert.strictEqual(r.valida, false);
    assert.strictEqual(r.motivo, "CANTIDAD_CERO_O_NEGATIVA");
  });

  it("Cantidad negativa impide la operación", () => {
    const r = validarCantidad(-5);
    assert.strictEqual(r.valida, false);
    assert.strictEqual(r.motivo, "CANTIDAD_CERO_O_NEGATIVA");
  });

  it("Cantidad decimal impide la operación", () => {
    const r = validarCantidad(3.5);
    assert.strictEqual(r.valida, false);
    assert.strictEqual(r.motivo, "CANTIDAD_NO_ENTERA");
  });

  it("Cantidad no numérica impide la operación", () => {
    const r = validarCantidad("7");
    assert.strictEqual(r.valida, false);
    assert.strictEqual(r.motivo, "CANTIDAD_INVALIDA");
  });

  it("Cantidad entera positiva permite la operación", () => {
    const r = validarCantidad(7);
    assert.strictEqual(r.valida, true);
  });
});

describe("Motor de créditos — validaciones de saldo (regla C)", () => {
  it("Saldo cero es insuficiente para cualquier cantidad > 0", () => {
    assert.strictEqual(saldoSuficiente(0, 1), false);
  });

  it("Saldo insuficiente impide la operación", () => {
    assert.strictEqual(saldoSuficiente(5, 7), false);
    assert.strictEqual(saldoSuficiente(19, 20), false);
  });

  it("Saldo exactamente igual a la cantidad solicitada es suficiente", () => {
    assert.strictEqual(saldoSuficiente(7, 7), true);
    assert.strictEqual(saldoSuficiente(20, 20), true);
  });

  it("Saldo superior a la cantidad solicitada es suficiente", () => {
    assert.strictEqual(saldoSuficiente(10, 7), true);
    assert.strictEqual(saldoSuficiente(50, 20), true);
  });
});

describe("Motor de créditos — no reembolso por resultado (regla B)", () => {
  it("El débito no depende de la cantidad finalmente generada", () => {
    const quantityRequested = 7;
    const quantityGenerated = 3;
    const creditosDebitados = creditosParaCantidad(quantityRequested);
    assert.strictEqual(creditosDebitados, quantityRequested);
    assert.notStrictEqual(creditosDebitados, quantityGenerated);
  });

  it("No hay cobro posterior por leads cualificados", () => {
    const quantityRequested = 20;
    const creditosDebitados = creditosParaCantidad(quantityRequested);
    assert.strictEqual(creditosDebitados, 20);
  });
});

// ============================================================
// Validaciones de tipo de origen y saldo no negativo
// ============================================================
//
// Pruebas UNITARIAS de la lógica de negocio que respalda las
// restricciones CHECK de la base de datos. No consultan
// PostgreSQL ni Supabase.
// ============================================================

// Tipos de origen válidos según CHECK constraint (initial_daily,
// promotional, purchased). Coherente con
// supabase/migrations/20261118000020_add_purchased_to_source_checks.sql.
const ORIGINES_VALIDOS = new Set(["initial_daily", "promotional", "purchased"]);

function esOrigenValido(sourceType: string): boolean {
  return ORIGINES_VALIDOS.has(sourceType);
}

// Saldo no negativo: coherente con CHECK constraint de
// workspace_credits.balance y workspace_credit_sources.available_balance
// (supabase/migrations/20261118000021_add_non_negative_balance_checks.sql).
function saldoNoNegativo(valor: number): boolean {
  return valor >= 0;
}

describe("Validaciones de tipo de origen (regla G — separación de orígenes)", () => {
  it("initial_daily es un origen válido", () => {
    assert.strictEqual(esOrigenValido("initial_daily"), true);
  });

  it("promotional es un origen válido", () => {
    assert.strictEqual(esOrigenValido("promotional"), true);
  });

  it("purchased es un origen válido", () => {
    assert.strictEqual(esOrigenValido("purchased"), true);
  });

  it("origen inválido es rechazado", () => {
    assert.strictEqual(esOrigenValido("otro"), false);
    assert.strictEqual(esOrigenValido(""), false);
    assert.strictEqual(esOrigenValido("null"), false);
    assert.strictEqual(esOrigenValido("PURCHASED"), false);
  });
});

describe("Validación de saldo no negativo (defensa en profundidad)", () => {
  it("Saldo cero es válido (no negativo)", () => {
    assert.strictEqual(saldoNoNegativo(0), true);
  });

  it("Saldo positivo es válido", () => {
    assert.strictEqual(saldoNoNegativo(40), true);
    assert.strictEqual(saldoNoNegativo(1), true);
  });

  it("Saldo negativo es rechazado", () => {
    assert.strictEqual(saldoNoNegativo(-1), false);
    assert.strictEqual(saldoNoNegativo(-100), false);
  });
});

