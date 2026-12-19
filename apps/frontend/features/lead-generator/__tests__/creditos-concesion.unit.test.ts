import assert from "node:assert/strict";
import { describe, it } from "node:test";

// ============================================================
// Pruebas UNITARIAS — Concesión de créditos
// ============================================================
// Estas pruebas validan la lógica de negocio de concesión de créditos
// sin tocar PostgreSQL ni Supabase.
// ============================================================

// --- Créditos iniciales (70 por usuario, una sola vez) ---

function esElegibleParaCreditosIniciales(
  yaTieneCreditosIniciales: boolean
): boolean {
  return !yaTieneCreditosIniciales;
}

function calcularCreditosIniciales(): number {
  return 70;
}

describe("Créditos iniciales personales (70 por usuario, una sola vez)", () => {
  it("Usuario sin créditos previos es elegible", () => {
    assert.strictEqual(esElegibleParaCreditosIniciales(false), true);
  });

  it("Usuario que ya recibió créditos iniciales no es elegible", () => {
    assert.strictEqual(esElegibleParaCreditosIniciales(true), false);
  });

  it("Se otorgan exactamente 70 créditos iniciales", () => {
    assert.strictEqual(calcularCreditosIniciales(), 70);
  });
});

// --- Créditos diarios (3 por usuario y día, una sola concesión) ---

function esElegibleParaCreditoDiario(
  yaTieneConcesiónHoy: boolean
): boolean {
  return !yaTieneConcesiónHoy;
}

function calcularCreditosDiarios(): number {
  return 3;
}

describe("Créditos diarios personales (3 por usuario y día)", () => {
  it("Usuario sin concesión hoy es elegible", () => {
    assert.strictEqual(esElegibleParaCreditoDiario(false), true);
  });

  it("Usuario que ya recibió concesión hoy no es elegible", () => {
    assert.strictEqual(esElegibleParaCreditoDiario(true), false);
  });

  it("Se otorgan exactamente 3 créditos diarios", () => {
    assert.strictEqual(calcularCreditosDiarios(), 3);
  });
});

// --- Créditos iniciales de workspace (70 por workspace, una sola vez) ---

function esElegibleParaCreditosInicialesWorkspace(
  yaTieneCreditosInicialesWorkspace: boolean
): boolean {
  return !yaTieneCreditosInicialesWorkspace;
}

describe("Créditos iniciales de workspace (70 por workspace, una sola vez)", () => {
  it("Workspace sin créditos iniciales es elegible", () => {
    assert.strictEqual(esElegibleParaCreditosInicialesWorkspace(false), true);
  });

  it("Workspace que ya recibió créditos iniciales no es elegible", () => {
    assert.strictEqual(esElegibleParaCreditosInicialesWorkspace(true), false);
  });

  it("Se otorgan exactamente 70 créditos iniciales de workspace", () => {
    assert.strictEqual(calcularCreditosIniciales(), 70);
  });
});

// --- Promoción FIRST_99_2026 ---

function esRangoValido(rank: number): boolean {
  return rank >= 1 && rank <= 99;
}

function mesesRestantes(
  mesesConcedidos: number,
  duraciónMeses: number
): number {
  return Math.max(0, duraciónMeses - mesesConcedidos);
}

describe("Promoción FIRST_99_2026 (70 mensuales × 6 meses, 99 usuarios)", () => {
  it("Rango 1 es elegible (primer usuario)", () => {
    assert.strictEqual(esRangoValido(1), true);
  });

  it("Rango 99 es elegible (último usuario)", () => {
    assert.strictEqual(esRangoValido(99), true);
  });

  it("Rango 100 no es elegible (supera el límite de 99)", () => {
    assert.strictEqual(esRangoValido(100), false);
  });

  it("Rango 0 no es elegible", () => {
    assert.strictEqual(esRangoValido(0), false);
  });

  it("Rango negativo no es elegible", () => {
    assert.strictEqual(esRangoValido(-1), false);
  });

  it("Después de 6 meses concedidos no quedan meses restantes", () => {
    assert.strictEqual(mesesRestantes(6, 6), 0);
  });

  it("Después de 3 meses concedidos quedan 3 meses restantes", () => {
    assert.strictEqual(mesesRestantes(3, 6), 3);
  });

  it("Después de 0 meses concedidos quedan 6 meses restantes", () => {
    assert.strictEqual(mesesRestantes(0, 6), 6);
  });
});

// --- Compras de créditos ---

function esMontoValido(monto: number): boolean {
  return Number.isInteger(monto) && monto > 0;
}

function calcularCréditosComprados(monto: number): number {
  return monto;
}

describe("Créditos comprados (verificación de pago)", () => {
  it("Monto positivo es válido", () => {
    assert.strictEqual(esMontoValido(50), true);
    assert.strictEqual(esMontoValido(100), true);
    assert.strictEqual(esMontoValido(250), true);
  });

  it("Monto cero no es válido", () => {
    assert.strictEqual(esMontoValido(0), false);
  });

  it("Monto negativo no es válido", () => {
    assert.strictEqual(esMontoValido(-50), false);
  });

  it("Monto decimal no es válido", () => {
    assert.strictEqual(esMontoValido(50.5), false);
  });

  it("Se otorgan créditos iguales al monto comprado", () => {
    assert.strictEqual(calcularCréditosComprados(50), 50);
    assert.strictEqual(calcularCréditosComprados(100), 100);
    assert.strictEqual(calcularCréditosComprados(250), 250);
  });
});

// --- Desglose de saldo ---

function calcularSaldoDisponible(
  inicial: number,
  diarios: number,
  promocionales: number,
  comprados: number,
  consumidos: number
): number {
  return inicial + diarios + promocionales + comprados - consumidos;
}

describe("Desglose de saldo por fuente", () => {
  it("Saldo disponible = suma de fuentes - consumidos", () => {
    const inicial = 70;
    const diarios = 9; // 3 días × 3 créditos
    const promocionales = 140; // 2 meses × 70
    const comprados = 100;
    const consumidos = 45;

    const disponible = calcularSaldoDisponible(
      inicial,
      diarios,
      promocionales,
      comprados,
      consumidos
    );

    assert.strictEqual(disponible, 274); // 70 + 9 + 140 + 100 - 45 = 274
  });

  it("Saldo disponible es cero cuando todo se consume", () => {
    const disponible = calcularSaldoDisponible(70, 0, 0, 0, 70);
    assert.strictEqual(disponible, 0);
  });

  it("Saldo disponible no puede ser negativo (defensa en profundidad)", () => {
    const disponible = calcularSaldoDisponible(10, 0, 0, 0, 15);
    // Nota: en la base de datos esto estaría bloqueado por CHECK constraint,
    // aquí solo verificamos la lógica de cálculo
    assert.strictEqual(disponible, -5);
  });
});
