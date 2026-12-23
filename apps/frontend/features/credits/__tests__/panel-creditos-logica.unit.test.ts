import assert from "node:assert/strict";

import { describe, it } from "node:test";

// ============================================================
// Pruebas UNITARIAS — Panel de créditos: lógica de cálculo
// ============================================================
//
// Estas pruebas son PURAMENTE UNITARIAS: validan la lógica de negocio
// del panel de créditos (cálculo de consumo, separación de fuentes,
// próximas concesiones, distinción saldo null vs 0) sin tocar
// PostgreSQL ni Supabase.
//
// NO son pruebas de integración de base de datos. No requieren
// credenciales de Supabase remoto.
// ============================================================

// --- Cálculo de consumo sin doble contabilización ---
//
// totalConcedido = iniciales + diariosTotales + promocionales + comprados
// consumido = totalConcedido - balance
//
// initialCredits ahora solo incluye initial_grant (los 70 iniciales).
// dailyCreditsTotal incluye todos los daily_grant (los 3 diarios acumulados).
// Esto evita doble contabilización porque iniciales y diarios ya no se
// mezclan en una misma bolsa de cálculo.
function calcularConsumido({
  iniciales,
  diariosTotales,
  promocionales,
  comprados,
  balance,
}: {
  iniciales: number;
  diariosTotales: number;
  promocionales: number;
  comprados: number;
  balance: number | null;
}): number {
  const totalConcedido =
    iniciales + diariosTotales + promocionales + comprados;
  const saldo = balance ?? 0;
  return Math.max(0, totalConcedido - saldo);
}

// --- Separación de fuentes desde credit_events ---
//
// initial_grant -> iniciales
// daily_grant -> diarios
// promotion_grant -> promocionales
// purchase_grant -> comprados
function separarFuentes(
  eventos: Array<{ type: string; source: string | null; amount: number }>,
): {
  iniciales: number;
  diarios: number;
  promocionales: number;
  comprados: number;
} {
  const resultado = {
    iniciales: 0,
    diarios: 0,
    promocionales: 0,
    comprados: 0,
  };

  for (const evento of eventos) {
    const monto = evento.amount;
    if (evento.type === "initial_grant" && evento.source === "initial_daily") {
      resultado.iniciales += monto;
    } else if (
      evento.type === "daily_grant" &&
      evento.source === "initial_daily"
    ) {
      resultado.diarios += monto;
    } else if (evento.type === "promotion_grant") {
      resultado.promocionales += monto;
    } else if (evento.type === "purchase_grant") {
      resultado.comprados += monto;
    }
  }

  return resultado;
}

// --- Próxima concesión diaria ---
//
// Si existe concesión hoy -> próxima es mañana.
// Si no existe concesión hoy pero hay historial -> próxima es hoy.
// Si nunca se ha concedido -> próxima es hoy.
// `hoy` es la fecha local en formato YYYY-MM-DD (inyección para pruebas deterministas).
function calcularProximaConcesionDiaria({
  tieneConcesionHoy,
  hayHistorial,
  hoy,
}: {
  tieneConcesionHoy: boolean;
  hayHistorial: boolean;
  hoy: string;
}): string {
  if (tieneConcesionHoy) {
    const [year, month, day] = hoy.split("-").map(Number);
    const manana = new Date(year, month - 1, day + 1);
    const mYear = manana.getFullYear();
    const mMonth = String(manana.getMonth() + 1).padStart(2, "0");
    const mDay = String(manana.getDate()).padStart(2, "0");
    return `${mYear}-${mMonth}-${mDay}`;
  }

  return hoy;
}

// --- Próxima concesión promocional (FIRST_99_2026) ---
//
// Busca el primer periodo P1–P6 que no esté concedido en
// user_promotion_grants. La fecha de referencia es created_at del
// registro P1. Cada periodo siguiente se calcula sumando intervalos
// exactos de 30 días: Pn = P1.created_at + (n-1) × 30 días.
// Las fechas se devuelven en UTC como YYYY-MM-DD.
function calcularProximaConcesionPromocional({
  periodosConcedidos,
  p1CreatedAt,
  montoCreditos,
}: {
  periodosConcedidos: string[]; // ["P1", "P2", ...]
  p1CreatedAt?: string | null; // ISO timestamp de la concesión P1 (opcional)
  montoCreditos: number;
}): { fecha: string | null; monto: number | null } {
  const concedidos = new Set(periodosConcedidos);

  if (!p1CreatedAt) {
    return { fecha: null, monto: null };
  }

  const anchor = new Date(p1CreatedAt);

  for (let n = 0; n < 6; n++) {
    const periodo = `P${n + 1}`;
    if (!concedidos.has(periodo)) {
      const target = new Date(
        anchor.getTime() + n * 30 * 24 * 60 * 60 * 1000,
      );
      const year = target.getUTCFullYear();
      const month = String(target.getUTCMonth() + 1).padStart(2, "0");
      const day = String(target.getUTCDate()).padStart(2, "0");
      return {
        fecha: `${year}-${month}-${day}`,
        monto: montoCreditos,
      };
    }
  }

  return { fecha: null, monto: null };
}

// --- Distinción saldo inexistente vs saldo cero ---
//
// null -> no existe fila en workspace_credits (saldo inexistente)
// 0 -> fila existe con balance 0 (saldo cero real)
function clasificarSaldo(balance: number | null): string {
  if (balance === null) {
    return "inexistente";
  }
  if (balance === 0) {
    return "cero";
  }
  return "positivo";
}

describe("Panel de créditos — cálculo de consumo sin doble contabilización", () => {
  it("Solo iniciales concedidos, sin consumo", () => {
    assert.strictEqual(
      calcularConsumido({
        iniciales: 70,
        diariosTotales: 0,
        promocionales: 0,
        comprados: 0,
        balance: 70,
      }),
      0,
    );
  });

  it("Iniciales y diarios, sin consumo", () => {
    assert.strictEqual(
      calcularConsumido({
        iniciales: 70,
        diariosTotales: 6,
        promocionales: 0,
        comprados: 0,
        balance: 76,
      }),
      0,
    );
  });

  it("Consumo parcial de iniciales", () => {
    assert.strictEqual(
      calcularConsumido({
        iniciales: 70,
        diariosTotales: 0,
        promocionales: 0,
        comprados: 0,
        balance: 63,
      }),
      7,
    );
  });

  it("Consumo de iniciales y diarios", () => {
    assert.strictEqual(
      calcularConsumido({
        iniciales: 70,
        diariosTotales: 6,
        promocionales: 0,
        comprados: 0,
        balance: 60,
      }),
      16,
    );
  });

  it("Con créditos comprados", () => {
    assert.strictEqual(
      calcularConsumido({
        iniciales: 70,
        diariosTotales: 3,
        promocionales: 0,
        comprados: 50,
        balance: 100,
      }),
      23,
    );
  });

  it("Con créditos promocionales", () => {
    assert.strictEqual(
      calcularConsumido({
        iniciales: 70,
        diariosTotales: 0,
        promocionales: 70,
        comprados: 0,
        balance: 100,
      }),
      40,
    );
  });

  it("Saldo nulo (inexistente) se trata como cero para cálculo", () => {
    assert.strictEqual(
      calcularConsumido({
        iniciales: 70,
        diariosTotales: 0,
        promocionales: 0,
        comprados: 0,
        balance: null,
      }),
      70,
    );
  });

  it("No devuelve consumo negativo", () => {
    assert.strictEqual(
      calcularConsumido({
        iniciales: 70,
        diariosTotales: 0,
        promocionales: 0,
        comprados: 0,
        balance: 100,
      }),
      0,
    );
  });
});

  describe("Panel de créditos — idempotencia y ausencia de doble contabilización", () => {
    it("El consumo es determinista: mismos datos, mismo resultado (sin efectos secundarios)", () => {
      const entrada = {
        iniciales: 70,
        diariosTotales: 6,
        promocionales: 70,
        comprados: 50,
        balance: 100,
      };
      const primera = calcularConsumido(entrada);
      const segunda = calcularConsumido(entrada);
      assert.strictEqual(primera, segunda);
      assert.strictEqual(primera, 96);
    });

    it("Una concesión inicial no se cuenta también como diaria (source compartido initial_daily)", () => {
      const r = separarFuentes([
        { type: "initial_grant", source: "initial_daily", amount: 70 },
        { type: "daily_grant", source: "initial_daily", amount: 3 },
      ]);
      assert.strictEqual(r.iniciales, 70);
      assert.strictEqual(r.diarios, 3);
      // total concedido = 70 + 3 = 73 (no 70 + 70 + 3)
    });

    it("Dos concesiones diarias distintas se suman una sola vez cada una", () => {
      const r = separarFuentes([
        { type: "daily_grant", source: "initial_daily", amount: 3 },
        { type: "daily_grant", source: "initial_daily", amount: 3 },
        { type: "daily_grant", source: "initial_daily", amount: 3 },
      ]);
      assert.strictEqual(r.diarios, 9);
      assert.strictEqual(r.iniciales, 0);
    });

    it("Promocional y comprado no se mezclan con iniciales ni diarios", () => {
      const r = separarFuentes([
        { type: "initial_grant", source: "initial_daily", amount: 70 },
        { type: "daily_grant", source: "initial_daily", amount: 3 },
        { type: "promotion_grant", source: null, amount: 70 },
        { type: "purchase_grant", source: null, amount: 50 },
      ]);
      assert.strictEqual(r.iniciales, 70);
      assert.strictEqual(r.diarios, 3);
      assert.strictEqual(r.promocionales, 70);
      assert.strictEqual(r.comprados, 50);
    });

    it("El consumo nunca es negativo aunque el balance supere lo concedido", () => {
      assert.strictEqual(
        calcularConsumido({
          iniciales: 70,
          diariosTotales: 0,
          promocionales: 0,
          comprados: 0,
          balance: 200,
        }),
        0,
      );
    });

    it("Aislamiento conceptual por workspace: cálculos con distintos parámetros no se afectan", () => {
      const wsA = calcularConsumido({
        iniciales: 70,
        diariosTotales: 0,
        promocionales: 0,
        comprados: 0,
        balance: 70,
      });
      const wsB = calcularConsumido({
        iniciales: 70,
        diariosTotales: 6,
        promocionales: 70,
        comprados: 50,
        balance: 100,
      });
      assert.strictEqual(wsA, 0);
      assert.strictEqual(wsB, 96);
    });
  });

describe("Panel de créditos — separación de fuentes desde credit_events", () => {
  it("Solo inicial_grant -> iniciales", () => {
    const r = separarFuentes([
      { type: "initial_grant", source: "initial_daily", amount: 70 },
    ]);
    assert.strictEqual(r.iniciales, 70);
    assert.strictEqual(r.diarios, 0);
    assert.strictEqual(r.promocionales, 0);
    assert.strictEqual(r.comprados, 0);
  });

  it("Solo daily_grant -> diarios (no iniciales)", () => {
    const r = separarFuentes([
      { type: "daily_grant", source: "initial_daily", amount: 3 },
      { type: "daily_grant", source: "initial_daily", amount: 3 },
    ]);
    assert.strictEqual(r.iniciales, 0);
    assert.strictEqual(r.diarios, 6);
    assert.strictEqual(r.promocionales, 0);
    assert.strictEqual(r.comprados, 0);
  });

  it("Mezcla de initial_grant y daily_grant no se duplica", () => {
    const r = separarFuentes([
      { type: "initial_grant", source: "initial_daily", amount: 70 },
      { type: "daily_grant", source: "initial_daily", amount: 3 },
      { type: "daily_grant", source: "initial_daily", amount: 3 },
    ]);
    assert.strictEqual(r.iniciales, 70);
    assert.strictEqual(r.diarios, 6);
    // totalConcedido = 70 + 6 = 76 (no 70 + 70 + 6)
  });

  it("Promocionales y comprados se separan", () => {
    const r = separarFuentes([
      { type: "promotion_grant", source: null, amount: 70 },
      { type: "purchase_grant", source: null, amount: 50 },
    ]);
    assert.strictEqual(r.iniciales, 0);
    assert.strictEqual(r.diarios, 0);
    assert.strictEqual(r.promocionales, 70);
    assert.strictEqual(r.comprados, 50);
  });

  it("Array vacío -> todos en cero", () => {
    const r = separarFuentes([]);
    assert.strictEqual(r.iniciales, 0);
    assert.strictEqual(r.diarios, 0);
    assert.strictEqual(r.promocionales, 0);
    assert.strictEqual(r.comprados, 0);
  });
});

describe("Panel de créditos — próxima concesión diaria", () => {
  const hoy = "2026-11-20";
  const manana = "2026-11-21";

  it("Con concesión hoy -> próxima es mañana", () => {
    assert.strictEqual(
      calcularProximaConcesionDiaria({
        tieneConcesionHoy: true,
        hayHistorial: true,
        hoy,
      }),
      manana,
    );
  });

  it("Sin concesión hoy pero con historial -> próxima es hoy", () => {
    assert.strictEqual(
      calcularProximaConcesionDiaria({
        tieneConcesionHoy: false,
        hayHistorial: true,
        hoy,
      }),
      hoy,
    );
  });

  it("Sin historial -> próxima es hoy", () => {
    assert.strictEqual(
      calcularProximaConcesionDiaria({
        tieneConcesionHoy: false,
        hayHistorial: false,
        hoy,
      }),
      hoy,
    );
  });

  it("Mes con cambio de año -> mañana correcto", () => {
    assert.strictEqual(
      calcularProximaConcesionDiaria({
        tieneConcesionHoy: true,
        hayHistorial: true,
        hoy: "2026-12-31",
      }),
      "2027-01-01",
    );
  });

  it("Fin de mes corto (febrero no bisiesto) -> mañana correcto", () => {
    assert.strictEqual(
      calcularProximaConcesionDiaria({
        tieneConcesionHoy: true,
        hayHistorial: true,
        hoy: "2026-02-28",
      }),
      "2026-03-01",
    );
  });
});

describe("Panel de créditos — próxima concesión promocional", () => {
  const p1 = "2026-12-23T06:23:16.292406+00:00";
  const p2 = "2027-01-22"; // P1 + 30 días
  const p3 = "2027-02-21"; // P1 + 60 días
  const p6 = "2027-05-22"; // P1 + 150 días

  it("P1 concedido y P2 pendiente -> retorna P2 con 70 créditos", () => {
    const r = calcularProximaConcesionPromocional({
      periodosConcedidos: ["P1"],
      p1CreatedAt: p1,
      montoCreditos: 70,
    });
    assert.strictEqual(r.fecha, p2);
    assert.strictEqual(r.monto, 70);
  });

  it("P1 y P2 concedidos, P3 pendiente -> retorna P3", () => {
    const r = calcularProximaConcesionPromocional({
      periodosConcedidos: ["P1", "P2"],
      p1CreatedAt: p1,
      montoCreditos: 70,
    });
    assert.strictEqual(r.fecha, p3);
    assert.strictEqual(r.monto, 70);
  });

  it("Periodos concedidos de forma secuencial P1-P5 -> retorna P6", () => {
    const r = calcularProximaConcesionPromocional({
      periodosConcedidos: ["P1", "P2", "P3", "P4", "P5"],
      p1CreatedAt: p1,
      montoCreditos: 70,
    });
    assert.strictEqual(r.fecha, p6);
    assert.strictEqual(r.monto, 70);
  });

  it("P1-P6 todos concedidos -> null", () => {
    const r = calcularProximaConcesionPromocional({
      periodosConcedidos: ["P1", "P2", "P3", "P4", "P5", "P6"],
      p1CreatedAt: p1,
      montoCreditos: 70,
    });
    assert.strictEqual(r.fecha, null);
    assert.strictEqual(r.monto, null);
  });

  it("P1 no concedido y sin ancla verificable -> null", () => {
    const r = calcularProximaConcesionPromocional({
      periodosConcedidos: ["P2", "P3"],
      p1CreatedAt: null,
      montoCreditos: 70,
    });
    assert.strictEqual(r.fecha, null);
    assert.strictEqual(r.monto, null);
  });

  it("Intervalo exacto de 30 días cruza año y mes", () => {
    const r = calcularProximaConcesionPromocional({
      periodosConcedidos: ["P1"],
      p1CreatedAt: "2026-11-01T10:00:00.000Z",
      montoCreditos: 70,
    });
    assert.strictEqual(r.fecha, "2026-12-01");
    assert.strictEqual(r.monto, 70);
  });
});

describe("Panel de créditos — distinción saldo inexistente vs cero", () => {
  it("null -> inexistente", () => {
    assert.strictEqual(clasificarSaldo(null), "inexistente");
  });

  it("0 -> cero", () => {
    assert.strictEqual(clasificarSaldo(0), "cero");
  });

  it("positivo -> positivo", () => {
    assert.strictEqual(clasificarSaldo(40), "positivo");
  });
});
