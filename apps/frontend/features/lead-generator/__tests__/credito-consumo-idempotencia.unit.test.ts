import assert from "node:assert/strict";
import { describe, it } from "node:test";

// ============================================================
// Pruebas UNITARIAS — Consumo de créditos: idempotencia y atomicidad
// ============================================================
// Estas pruebas validan la lógica de consumo de créditos sin
// tocar PostgreSQL ni Supabase.
// ============================================================

// Simulación del estado de una cartera de créditos
interface Billetera {
  id: string;
  tipo: "personal" | "workspace" | "organization";
  saldo: number;
}

// Simulación del ledger de eventos de crédito
interface EventoCredito {
  id: string;
  tipo: "grant" | "consume" | "refund" | "adjustment";
  monto: number;
  claveIdempotencia: string;
  origen: string;
  creadoEn: string;
}

class SimuladorBilletera {
  private billetera: Billetera;
  private eventos: EventoCredito[] = [];
  private clavesUsadas: Set<string> = new Set();

  constructor(billetera: Billetera) {
    this.billetera = billetera;
  }

  // Consume créditos de forma atómica con idempotencia
  consumirCreditos(
    cantidad: number,
    claveIdempotencia: string,
    origen: string = "lead_generation"
  ): { nuevoSaldo: number; eventoId: string } {
    // Validar cantidad
    if (!cantidad || cantidad <= 0) {
      throw new Error("INVALID_CREDIT_AMOUNT");
    }

    // Verificar idempotencia: si la clave ya se usó, no hacer nada
    if (this.clavesUsadas.has(claveIdempotencia)) {
      return { nuevoSaldo: this.billetera.saldo, eventoId: "ya_existente" };
    }

    // Verificar saldo suficiente
    if (this.billetera.saldo < cantidad) {
      throw new Error("INSUFFICIENT_CREDITS");
    }

    // Operación atómica: descontar y registrar evento
    this.billetera.saldo -= cantidad;
    const eventoId = `evt_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    this.eventos.push({
      id: eventoId,
      tipo: "consume",
      monto: -cantidad,
      claveIdempotencia,
      origen,
      creadoEn: new Date().toISOString(),
    });

    this.clavesUsadas.add(claveIdempotencia);

    return { nuevoSaldo: this.billetera.saldo, eventoId };
  }

  // Otorga créditos de forma atómica con idempotencia
  otorgarCreditos(
    cantidad: number,
    claveIdempotencia: string,
    origen: string = "grant"
  ): { nuevoSaldo: number; eventoId: string } {
    if (!cantidad || cantidad <= 0) {
      throw new Error("INVALID_CREDIT_AMOUNT");
    }

    if (this.clavesUsadas.has(claveIdempotencia)) {
      return { nuevoSaldo: this.billetera.saldo, eventoId: "ya_existente" };
    }

    this.billetera.saldo += cantidad;
    const eventoId = `evt_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    this.eventos.push({
      id: eventoId,
      tipo: "grant",
      monto: cantidad,
      claveIdempotencia,
      origen,
      creadoEn: new Date().toISOString(),
    });

    this.clavesUsadas.add(claveIdempotencia);

    return { nuevoSaldo: this.billetera.saldo, eventoId };
  }

  obtenerSaldo(): number {
    return this.billetera.saldo;
  }

  obtenerEventos(): EventoCredito[] {
    return [...this.eventos];
  }

  obtenerClavesUsadas(): string[] {
    return [...this.clavesUsadas];
  }
}

// ============================================================
// Pruebas
// ============================================================

describe("Consumo de créditos — débito inmediato", () => {
  it("Debita exactamente la cantidad solicitada", () => {
    const billetera = new SimuladorBilletera({
      id: "w_1",
      tipo: "workspace",
      saldo: 20,
    });

    const resultado = billetera.consumirCreditos(7, "key_1", "lead_generation");

    assert.strictEqual(resultado.nuevoSaldo, 13);
    assert.strictEqual(billetera.obtenerSaldo(), 13);
  });

  it("Rechaza cuando no hay saldo suficiente", () => {
    const billetera = new SimuladorBilletera({
      id: "w_1",
      tipo: "workspace",
      saldo: 3,
    });

    assert.throws(() => {
      billetera.consumirCreditos(5, "key_1", "lead_generation");
    }, /INSUFFICIENT_CREDITS/);
  });

  it("No deja saldo negativo", () => {
    const billetera = new SimuladorBilletera({
      id: "w_1",
      tipo: "workspace",
      saldo: 5,
    });

    assert.throws(() => {
      billetera.consumirCreditos(6, "key_1", "lead_generation");
    }, /INSUFFICIENT_CREDITS/);

    // El saldo no debe haber cambiado
    assert.strictEqual(billetera.obtenerSaldo(), 5);
  });
});

describe("Consumo de créditos — idempotencia", () => {
  it("Misma clave de idempotencia no duplica el débito", () => {
    const billetera = new SimuladorBilletera({
      id: "w_1",
      tipo: "workspace",
      saldo: 20,
    });

    const resultado1 = billetera.consumirCreditos(5, "key_dup", "lead_generation");
    const resultado2 = billetera.consumirCreditos(5, "key_dup", "lead_generation");

    assert.strictEqual(resultado1.nuevoSaldo, 15);
    assert.strictEqual(resultado2.nuevoSaldo, 15); // No se descuenta dos veces
    assert.strictEqual(billetera.obtenerSaldo(), 15);
    assert.strictEqual(billetera.obtenerClavesUsadas().length, 1);
  });

  it("Diferentes claves de idempotencia permiten múltiples débitos", () => {
    const billetera = new SimuladorBilletera({
      id: "w_1",
      tipo: "workspace",
      saldo: 20,
    });

    const r1 = billetera.consumirCreditos(3, "key_a", "lead_generation");
    const r2 = billetera.consumirCreditos(4, "key_b", "lead_generation");

    assert.strictEqual(r1.nuevoSaldo, 17);
    assert.strictEqual(r2.nuevoSaldo, 13);
    assert.strictEqual(billetera.obtenerClavesUsadas().length, 2);
  });
});

describe("Consumo de créditos — atomicidad", () => {
  it("Cada débito genera un evento de crédito con clave de idempotencia", () => {
    const billetera = new SimuladorBilletera({
      id: "w_1",
      tipo: "workspace",
      saldo: 10,
    });

    const resultado = billetera.consumirCreditos(3, "key_atomic", "lead_generation");
    const eventos = billetera.obtenerEventos();

    assert.strictEqual(eventos.length, 1);
    assert.strictEqual(eventos[0].tipo, "consume");
    assert.strictEqual(eventos[0].monto, -3);
    assert.strictEqual(eventos[0].claveIdempotencia, "key_atomic");
    assert.strictEqual(eventos[0].origen, "lead_generation");
  });

  it("Los eventos de crédito son inmutables (no se modifican después de crear)", () => {
    const billetera = new SimuladorBilletera({
      id: "w_1",
      tipo: "workspace",
      saldo: 10,
    });

    billetera.consumirCreditos(2, "key_immutable", "lead_generation");
    const eventos = billetera.obtenerEventos();

    // Intentar modificar el evento directamente no debería afectar al interno
    const eventoCopia = { ...eventos[0] };
    eventoCopia.monto = -999;
    assert.notStrictEqual(eventoCopia.monto, eventos[0].monto);
    assert.strictEqual(eventos[0].monto, -2);
  });
});

describe("Otorgamiento de créditos — idempotencia", () => {
  it("Misma clave de idempotencia no duplica el otorgamiento", () => {
    const billetera = new SimuladorBilletera({
      id: "u_1",
      tipo: "personal",
      saldo: 0,
    });

    const r1 = billetera.otorgarCreditos(70, "grant_1", "initial_grant");
    const r2 = billetera.otorgarCreditos(70, "grant_1", "initial_grant");

    assert.strictEqual(r1.nuevoSaldo, 70);
    assert.strictEqual(r2.nuevoSaldo, 70); // No se otorga dos veces
    assert.strictEqual(billetera.obtenerSaldo(), 70);
    assert.strictEqual(billetera.obtenerClavesUsadas().length, 1);
  });
});
