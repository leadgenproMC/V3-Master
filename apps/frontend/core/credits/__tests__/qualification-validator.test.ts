import assert from "node:assert/strict";

import { describe, it } from "node:test";

import {
  validarCualificacionCobrable,
} from "../services/qualification-validator.ts";

describe("qualification-validator — cualificaciones cobrables", () => {

  it("'Oportunidad' es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable("Oportunidad"), true);
  });

  it("'Alta oportunidad' es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable("Alta oportunidad"), true);
  });

  it("'Por revisar' NO es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable("Por revisar"), false);
  });

  it("'Baja' NO es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable("Baja"), false);
  });

  it("'pending' NO es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable("pending"), false);
  });

  it("null NO es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable(null), false);
  });

  it("undefined NO es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable(undefined), false);
  });

  it("cadena vacía NO es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable(""), false);
  });

  it("cualificación con espacios extra se trimea antes de validar", () => {
    assert.strictEqual(validarCualificacionCobrable("  Oportunidad  "), true);
    assert.strictEqual(validarCualificacionCobrable("  Alta oportunidad  "), true);
  });

  it("cualificación desconocida NO es cobrable", () => {
    assert.strictEqual(validarCualificacionCobrable("Otra cosa"), false);
  });
});
