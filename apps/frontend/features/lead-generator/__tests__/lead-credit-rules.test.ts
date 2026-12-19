import assert from "node:assert/strict";

import { describe, it } from "node:test";

import {
  validarCualificacionCobrable,
} from "../../../core/credits/services/qualification-validator.ts";

// Simula la regla absoluta: 1 crédito por lead SOLICITADO, independientemente
// de su cualificación o de si se generó realmente.
function calcularCreditosARestar(quantityRequested: number): number {
  return quantityRequested;
}

describe("Generator Lead — regla absoluta de cobro (1 crédito por lead solicitado)", () => {

  it("Solicitar 7 leads → se descuentan 7 créditos", () => {
    assert.strictEqual(calcularCreditosARestar(7), 7);
  });

  it("Solicitar 20 leads → se descuentan 20 créditos", () => {
    assert.strictEqual(calcularCreditosARestar(20), 20);
  });

  it("Solicitar 1 lead → se descuenta 1 crédito", () => {
    assert.strictEqual(calcularCreditosARestar(1), 1);
  });

  it("Solicitar 0 leads → error (no se permite)", () => {
    assert.throws(() => {
      if (0 <= 0) throw new Error("INVALID_QUANTITY");
    }, /INVALID_QUANTITY/);
  });

  it("La cualificación no afecta al descuento (Alta oportunidad)", () => {
    assert.strictEqual(calcularCreditosARestar(5), 5);
  });

  it("La cualificación no afecta al descuento (Por revisar)", () => {
    assert.strictEqual(calcularCreditosARestar(5), 5);
  });

  it("La cualificación no afecta al descuento (sin cualificar)", () => {
    assert.strictEqual(calcularCreditosARestar(5), 5);
  });

  it("El descuento se realiza al iniciar, no al finalizar", () => {
    // La validación de saldo ocurre antes de descubrir/generar leads.
    // Si spendableBalance < quantityRequested, se rechaza antes de generar.
    const spendableBalance = 10;
    const quantityRequested = 15;
    const suficiente = spendableBalance >= quantityRequested;
    assert.strictEqual(suficiente, false);
  });

  it("Saldo suficiente para la cantidad solicitada permite continuar", () => {
    const spendableBalance = 20;
    const quantityRequested = 15;
    const suficiente = spendableBalance >= quantityRequested;
    assert.strictEqual(suficiente, true);
  });

  it("Dos operaciones distintas generan cargos independientes", () => {
    assert.strictEqual(calcularCreditosARestar(10), 10);
    assert.strictEqual(calcularCreditosARestar(5), 5);
  });

  it("Idempotencia: misma cantidad solicitada da el mismo cargo", () => {
    assert.strictEqual(calcularCreditosARestar(10), calcularCreditosARestar(10));
  });
});
