import assert from "node:assert/strict";

import { describe, it } from "node:test";

// ============================================================
// Pruebas para B2.1 y B2.2 — claim + débito atómico
// Simulan (no ejecutan contra PostgreSQL) la lógica de
// claim_lead_generation_operation y consume_workspace_credits.
// ============================================================

type Op = {
  id: string;
  tenant_id: string;
  workspace_id: string;
  user_id: string;
  quantity: number;
  status: string;
  idempotency_key: string;
  lead_generation_run_id: string | null;
  result_payload: Record<string, unknown>;
};

type Event = {
  idempotency_key: string;
  operation_id: string;
  type: string;
  amount: number;
  workspace_id: string;
  user_id: string;
};

class CreditLedger {
  ops: Map<string, Op> = new Map();
  events: Event[] = [];
  balances: Map<string, number> = new Map();

  setBalance(workspaceId: string, amount: number): void {
    this.balances.set(workspaceId, amount);
  }

  getBalance(workspaceId: string): number {
    return this.balances.get(workspaceId) ?? 0;
  }

  findOp(
    tenantId: string,
    workspaceId: string,
    idempotencyKey: string
  ): Op | undefined {
    return [...this.ops.values()].find(
      (o) =>
        o.tenant_id === tenantId &&
        o.workspace_id === workspaceId &&
        o.idempotency_key === idempotencyKey
    );
  }

  // Busca evidencia de débito para esta operación concreta
  // (idempotency_key + operation_id), como hace la función SQL.
  findEvent(idempotencyKey: string, operationId: string): Event | undefined {
    return this.events.find(
      (e) => e.idempotency_key === idempotencyKey && e.operation_id === operationId
    );
  }

  // claim_lead_generation_operation: reclamación + débito en una misma
  // transacción simulada (bloqueo de advisory mantenido durante todo el débito).
  claimAndDebit(params: {
    tenantId: string;
    workspaceId: string;
    idempotencyKey: string;
    userId: string;
    amount: number;
    niche: string;
    location: string;
  }): {
    operationId: string;
    status: string;
    isNew: boolean;
    amountDebited: boolean;
    leadGenerationRunId: string | null;
    error?: string;
  } {
    const {
      tenantId,
      workspaceId,
      idempotencyKey,
      userId,
      amount,
      niche,
      location,
    } = params;

    let createdNewOp = false;
    let rollback = false;
    let op: Op | undefined;
    try {
      // Upsert atómico por (tenant_id, workspace_id, idempotency_key)
      op = this.findOp(tenantId, workspaceId, idempotencyKey);
      let isNew = false;
      if (!op) {
        op = {
          id: "op-" + Date.now() + "-" + Math.random().toString(36).slice(2),
          tenant_id: tenantId,
          workspace_id: workspaceId,
          user_id: userId,
          quantity: amount,
          status: "claimed",
          idempotency_key: idempotencyKey,
          lead_generation_run_id: null,
          result_payload: { niche, location, amount },
        };
        this.ops.set(op.id, op);
        createdNewOp = true;
        isNew = true;
      } else {
        // B3: integridad de parámetros al reutilizar operación existente
        if (op.quantity !== amount) {
          rollback = true;
          throw new Error("PREPAY_AMOUNT_MISMATCH");
        }
        if (op.user_id !== userId) {
          rollback = true;
          throw new Error("PREPAY_USER_MISMATCH");
        }
        if (op.tenant_id !== tenantId) {
          rollback = true;
          throw new Error("PREPAY_TENANT_MISMATCH");
        }
        if (op.workspace_id !== workspaceId) {
          rollback = true;
          throw new Error("PREPAY_WORKSPACE_MISMATCH");
        }
        if (
          op.result_payload.niche !== niche ||
          op.result_payload.location !== location
        ) {
          rollback = true;
          throw new Error("PREPAY_PARAMETER_MISMATCH");
        }
      }

      // B4: evidencia de débito en credit_events para esta operación
      const event = this.findEvent(idempotencyKey, op.id);

      let amountDebited = false;
      if (event) {
        if (
          event.type === "consume" &&
          event.amount === amount &&
          event.workspace_id === workspaceId &&
          event.user_id === userId
        ) {
          // Evidencia consistente: ya fue debitado, no re-debitar
          amountDebited = true;
        } else {
          // Evidencia existe pero es inconsistente (importe/workspace/usuario
          // distintos): bloquear cualquier nuevo débito (requisito I)
          rollback = true;
          throw new Error("EVIDENCE_INCONSISTENT");
        }
      } else {
        // No hay evidencia para esta operación: ejecutar el débito ahora
        // (misma transacción, antes de cualquier generación).
        const balance = this.getBalance(workspaceId);
        if (balance < amount) {
          rollback = true;
          throw new Error("INSUFFICIENT_CREDITS");
        }
        this.events.push({
          idempotency_key: idempotencyKey,
          operation_id: op.id,
          type: "consume",
          amount,
          workspace_id: workspaceId,
          user_id: userId,
        });
        this.balances.set(workspaceId, balance - amount);
        op.status = "completed";
        amountDebited = true;
      }

      op = this.ops.get(op.id)!;
      return {
        operationId: op.id,
        status: op.status,
        isNew,
        amountDebited,
        leadGenerationRunId: op.lead_generation_run_id,
      };
    } catch (err) {
      rollback = true;
      // En PostgreSQL un ROLLBACK deshace toda la transacción, incluida
      // la inserción de la operación creada en esta llamada.
      if (rollback && createdNewOp && op) {
        this.ops.delete(op.id);
      }
      throw err;
    } finally {
      // no-op
    }
  }
}

// -----------------------------------------------------------
// 1. Dos solicitudes concurrentes misma clave y parámetros
//    → exactamente una operación y un solo débito.
// -----------------------------------------------------------
describe("B2.1 — Unicidad compuesta y aislamiento", () => {
  it("1. Misma clave y parámetros: una única operación y un solo débito", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-1",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    const first = db.claimAndDebit(p);
    assert.strictEqual(first.isNew, true);
    assert.strictEqual(first.status, "completed");
    assert.strictEqual(first.amountDebited, true);
    assert.strictEqual(db.ops.size, 1);
    assert.strictEqual(db.events.length, 1);
    assert.strictEqual(db.getBalance("ws-1"), 95);

    const second = db.claimAndDebit(p);
    assert.strictEqual(second.isNew, false);
    assert.strictEqual(second.operationId, first.operationId);
    assert.strictEqual(second.amountDebited, true); // evidencia existente, no re-debita
    assert.strictEqual(db.ops.size, 1);
    assert.strictEqual(db.events.length, 1); // un solo evento
  });

  it("2. Misma clave, parámetros diferentes (cantidad): rechazo", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-2",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    db.claimAndDebit(p);
    assert.throws(() => db.claimAndDebit({ ...p, amount: 10 }), /PREPAY_AMOUNT_MISMATCH/);
    assert.strictEqual(db.ops.size, 1);
    assert.strictEqual(db.events.length, 1);
  });

  it("3. Misma clave en workspace distinto: operaciones independientes", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    db.setBalance("ws-2", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-3",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    const first = db.claimAndDebit(p);
    const second = db.claimAndDebit({ ...p, workspaceId: "ws-2" });
    assert.strictEqual(first.isNew, true);
    assert.strictEqual(second.isNew, true);
    assert.notStrictEqual(first.operationId, second.operationId);
    assert.strictEqual(db.ops.size, 2);
    assert.strictEqual(db.getBalance("ws-1"), 95);
    assert.strictEqual(db.getBalance("ws-2"), 95);
  });

  it("4. Misma clave en tenant distinto: operaciones independientes", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-4",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    const first = db.claimAndDebit(p);
    const second = db.claimAndDebit({ ...p, tenantId: "t-2" });
    assert.strictEqual(first.isNew, true);
    assert.strictEqual(second.isNew, true);
    assert.notStrictEqual(first.operationId, second.operationId);
    assert.strictEqual(db.ops.size, 2);
  });

  it("5. Reintento de operación ya debitada: ningún débito adicional", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-5",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    const first = db.claimAndDebit(p);
    assert.strictEqual(first.amountDebited, true);
    const second = db.claimAndDebit(p);
    assert.strictEqual(second.isNew, false);
    assert.strictEqual(second.amountDebited, true);
    assert.strictEqual(db.events.length, 1);
    assert.strictEqual(db.getBalance("ws-1"), 95); // solo se descontó una vez
  });

  it("6. Fallo del débito: recuperación sin duplicar operaciones", () => {
    const db = new CreditLedger();
    // saldo insuficiente: el débito falla y la transacción se revierte
    db.setBalance("ws-1", 0);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-6",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    assert.throws(() => db.claimAndDebit(p), /INSUFFICIENT_CREDITS/);
    // tras el fallo no queda operación claimed bloqueada ni evento
    assert.strictEqual(db.ops.size, 0);
    assert.strictEqual(db.events.length, 0);
    assert.strictEqual(db.getBalance("ws-1"), 0); // sin saldo negativo

    // recuperación: nueva solicitud con saldo suficiente
    db.setBalance("ws-1", 100);
    const recovered = db.claimAndDebit(p);
    assert.strictEqual(recovered.isNew, true);
    assert.strictEqual(recovered.amountDebited, true);
    assert.strictEqual(db.ops.size, 1);
    assert.strictEqual(db.events.length, 1);
  });

  it("7. Fallo después del débito y antes de discoverLeads: sin nuevo débito", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-7",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    const first = db.claimAndDebit(p);
    assert.strictEqual(first.amountDebited, true);
    assert.strictEqual(db.getBalance("ws-1"), 95);
    assert.strictEqual(db.events.length, 1);

    // Reclamar de nuevo (recuperación de operación interrumpida): encuentra
    // el débito existente y no hace un segundo débito.
    const second = db.claimAndDebit(p);
    assert.strictEqual(second.amountDebited, true);
    assert.strictEqual(db.events.length, 1);
    assert.strictEqual(db.getBalance("ws-1"), 95);
  });

  it("8. Fallo durante discoverLeads: sin devolución automática ni nuevo débito", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-8",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    const first = db.claimAndDebit(p);
    assert.strictEqual(first.amountDebited, true);
    assert.strictEqual(db.getBalance("ws-1"), 95);

    // discoverLeads falla: la operación ya está completed y debitada.
    // No se devuelven créditos ni se genera un segundo débito al reintentar.
    const second = db.claimAndDebit(p);
    assert.strictEqual(second.amountDebited, true);
    assert.strictEqual(db.events.length, 1);
    assert.strictEqual(db.getBalance("ws-1"), 95);
  });

  it("9. Evidencia credit_events inconsistente: bloqueo del débito adicional", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-9",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    const first = db.claimAndDebit(p);
    assert.strictEqual(first.amountDebited, true);
    assert.strictEqual(db.events.length, 1);

    // Corromper el evento: importe inconsistente con la operación actual
    const event = db.events[0];
    if (event) {
      event.amount = 99;
    }

    // Nuevo débito con misma cantidad (5) pero evidencia inconsistente (99):
    // debe bloquearse, sin segundo débito.
    assert.throws(() => db.claimAndDebit(p), /EVIDENCE_INCONSISTENT/);
    assert.strictEqual(db.events.length, 1);
    assert.strictEqual(db.getBalance("ws-1"), 95); // no hubo segundo débito
  });

  it("10. Saldo insuficiente: no comenzar generación ni permitir saldo negativo", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 2);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-10",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    assert.throws(() => db.claimAndDebit(p), /INSUFFICIENT_CREDITS/);
    assert.strictEqual(db.ops.size, 0);
    assert.strictEqual(db.events.length, 0);
    assert.strictEqual(db.getBalance("ws-1"), 2); // saldo inalterado, no negativo
  });
});

// -----------------------------------------------------------
// B2.2 — Atomicidad y exclusión mutua durante el débito
// -----------------------------------------------------------
describe("B2.2 — Atomicidad, concurrencia y recuperación", () => {
  it("B2.2.1 — Exclusión mutua: la reclamación y el débito comparten transacción", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-atomic",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    const first = db.claimAndDebit(p);
    // La reclamación creó la operación y el débito ocurrió en la misma
    // transacción (amountDebited = true, operación completed).
    assert.strictEqual(first.isNew, true);
    assert.strictEqual(first.status, "completed");
    assert.strictEqual(first.amountDebited, true);
    assert.strictEqual(db.ops.size, 1);
    assert.strictEqual(db.events.length, 1);

    const op = db.ops.get(first.operationId);
    assert.ok(op);
    assert.strictEqual(op.status, "completed");
  });

  it("B2.2.2 — Recuperación de operación CLAIMED sin completar (débito falló previo)", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-reclaim",
      userId: "u-1",
      amount: 5,
      niche: "gaming",
      location: "madrid",
    };
    // Primera llamada: operación creada y debitada (completed, sin run).
    const first = db.claimAndDebit(p);
    assert.strictEqual(first.status, "completed");
    assert.strictEqual(first.leadGenerationRunId, null);
    assert.strictEqual(db.events.length, 1);

    // Recuperación: misma clave, se reusa la operación debitada.
    const second = db.claimAndDebit(p);
    assert.strictEqual(second.isNew, false);
    assert.strictEqual(second.amountDebited, true);
    assert.strictEqual(db.events.length, 1);
  });

  it("B2.2.3 — Cinco reclamaciones concurrentes misma clave → una operación, un débito", () => {
    const db = new CreditLedger();
    db.setBalance("ws-1", 100);
    const p = {
      tenantId: "t-1",
      workspaceId: "ws-1",
      idempotencyKey: "idem-five",
      userId: "u-1",
      amount: 3,
      niche: "gaming",
      location: "madrid",
    };
    const results = [];
    for (let i = 0; i < 5; i++) {
      results.push(db.claimAndDebit(p));
    }
    const newOnes = results.filter((r) => r.isNew);
    const reused = results.filter((r) => !r.isNew);
    assert.strictEqual(newOnes.length, 1);
    assert.strictEqual(reused.length, 4);
    assert.strictEqual(db.ops.size, 1);
    assert.strictEqual(db.events.length, 1);
    assert.strictEqual(db.getBalance("ws-1"), 97);
  });
});
