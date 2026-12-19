// ============================================================
// Pruebas de integración — RPCs de créditos contra Supabase local
// Puerto 54200 (PostgreSQL) y 54203 (API)
// ============================================================
// Estas pruebas se ejecutan contra el entorno aislado
// supabase-test-leadgenpro-032. Requieren:
//   SUPABASE_URL=http://127.0.0.1:54203
//   SUPABASE_SERVICE_ROLE_KEY=<service_role_key>
// ============================================================

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createSupabaseAdmin } from "../../../lib/supabase/admin.ts";

function hasCredentials(): boolean {
  return !!process.env?.SUPABASE_URL && !!process.env?.SUPABASE_SERVICE_ROLE_KEY;
}

const db = hasCredentials() ? createSupabaseAdmin() : null;

// Identificadores de prueba (usuarioA miembro de ws1)
const TEST_USER_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const TEST_WORKSPACE_ID = "22222222-2222-2222-2222-222222222222";

async function getWorkspaceBalance(workspaceId: string): Promise<number> {
  if (!db) return 0;
  const { data, error } = await db
    .from("workspace_credits")
    .select("balance")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error || !data) {
    return 0;
  }
  return Number(data.balance ?? 0);
}

async function countCreditEvents(workspaceId: string, idempotencyKey?: string): Promise<number> {
  if (!db) return 0;
  let query = db
    .from("credit_events")
    .select("id")
    .eq("workspace_id", workspaceId);

  if (idempotencyKey) {
    query = query.eq("idempotency_key", idempotencyKey);
  }

  const { data, error } = await query;
  if (error || !data) {
    return 0;
  }
  return data.length;
}

async function countOperations(workspaceId: string, idempotencyKey?: string): Promise<number> {
  if (!db) return 0;
  let query = db
    .from("operation_records")
    .select("id")
    .eq("workspace_id", workspaceId);

  if (idempotencyKey) {
    query = query.eq("idempotency_key", idempotencyKey);
  }

  const { data, error } = await query;
  if (error || !data) {
    return 0;
  }
  return data.length;
}

async function setupWorkspaceCredits(workspaceId: string, balance: number): Promise<void> {
  if (!db) return;
  await db
    .from("workspace_credits")
    .upsert(
      { workspace_id: workspaceId, balance, updated_at: new Date().toISOString() },
      { onConflict: "workspace_id" }
    );
}

async function cleanupTestData(idempotencyKey: string): Promise<void> {
  if (!db) return;
  await db.from("credit_events").delete().eq("idempotency_key", idempotencyKey);
  await db.from("operation_records").delete().eq("idempotency_key", idempotencyKey);
}

function skipIfNoCredentials() {
  if (!hasCredentials()) {
    console.log("  [skip] SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY no configurados");
    return true;
  }
  if (!db) {
    console.log("  [skip] no se pudo crear cliente Supabase admin");
    return true;
  }
  return false;
}

describe("Integración — claim_lead_generation_operation y consume_workspace_credits", () => {

  describe("Débito inmediato y atómico", () => {
    it("concede 70 créditos iniciales a workspace nuevo de forma idempotente", async () => {
      if (skipIfNoCredentials()) return;

      const idempotencyKey = `integ-init-${Date.now()}`;

      try {
        // Asegurar saldo inicial conocido
        await setupWorkspaceCredits(TEST_WORKSPACE_ID, 100);

        // Conceder 70 créditos iniciales
        const { data: result, error } = await db!.rpc("grant_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 70,
          p_event_type: "initial_grant",
          p_idempotency_key: idempotencyKey,
          p_source_type: "initial_daily",
        });

        assert.ifError(error);
        assert.ok(result, "la RPC debe devolver saldo");
        assert.strictEqual(Number(result), 170, "saldo debe ser 100 + 70 = 170");

        // Verificar ledger
        const eventCount = await countCreditEvents(TEST_WORKSPACE_ID, idempotencyKey);
        assert.strictEqual(eventCount, 1, "debe existir exactamente un evento de crédito");

        // Segunda llamada con misma clave → idempotente, sin segundo débito
        const { data: result2, error: error2 } = await db!.rpc("grant_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 70,
          p_event_type: "initial_grant",
          p_idempotency_key: idempotencyKey,
          p_source_type: "initial_daily",
        });

        assert.ifError(error2);
        assert.strictEqual(Number(result2), 170, "saldo debe seguir siendo 170 (no 240)");

        const eventCount2 = await countCreditEvents(TEST_WORKSPACE_ID, idempotencyKey);
        assert.strictEqual(eventCount2, 1, "solo un evento de crédito tras llamada idempotente");

        const opCount = await countOperations(TEST_WORKSPACE_ID, idempotencyKey);
        assert.strictEqual(opCount, 0, "grant_workspace_credits no crea operation_records");

      } finally {
        await cleanupTestData(idempotencyKey);
      }
    });

    it("débito de 10 créditos reduce saldo exactamente", async () => {
      if (skipIfNoCredentials()) return;

      const idempotencyKey = `integ-debit-${Date.now()}`;

      try {
        await setupWorkspaceCredits(TEST_WORKSPACE_ID, 100);

        const before = await getWorkspaceBalance(TEST_WORKSPACE_ID);
        assert.strictEqual(before, 100);

        const { data: result, error } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 10,
          p_idempotency_key: idempotencyKey,
          p_operation_id: null,
          p_source_preference: "lead_generation",
        });

        assert.ifError(error);
        assert.ok(result);
        assert.strictEqual(Number(result), 90, "saldo tras débito de 10 debe ser 90");

        const after = await getWorkspaceBalance(TEST_WORKSPACE_ID);
        assert.strictEqual(after, 90, "saldo en BD debe ser 90");

        // Verificar ledger
        const eventCount = await countCreditEvents(TEST_WORKSPACE_ID, idempotencyKey);
        assert.strictEqual(eventCount, 1, "debe existir un evento de consumo");
      } finally {
        await cleanupTestData(idempotencyKey);
      }
    });

    it("saldo insuficiente → rechazo sin modificar saldo", async () => {
      if (skipIfNoCredentials()) return;

      const idempotencyKey = `integ-insuf-${Date.now()}`;

      try {
        await setupWorkspaceCredits(TEST_WORKSPACE_ID, 5);

        const before = await getWorkspaceBalance(TEST_WORKSPACE_ID);
        assert.strictEqual(before, 5);

        const { data: result, error } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 10,
          p_idempotency_key: idempotencyKey,
          p_operation_id: null,
          p_source_preference: "lead_generation",
        });

        assert.ok(error, "debe rechazar débito con saldo insuficiente");
        assert.ok(!result, "no debe devolver saldo en caso de error");

        const after = await getWorkspaceBalance(TEST_WORKSPACE_ID);
        assert.strictEqual(after, 5, "saldo debe permanecer inalterado tras error");

        const eventCount = await countCreditEvents(TEST_WORKSPACE_ID, idempotencyKey);
        assert.strictEqual(eventCount, 0, "no debe existir evento de crédito tras rechazo");
      } finally {
        await cleanupTestData(idempotencyKey);
      }
    });
  });

  describe("Idempotencia", () => {
    it("misma clave + mismos parámetros → un solo débito", async () => {
      if (skipIfNoCredentials()) return;

      const idempotencyKey = `integ-idem-${Date.now()}`;

      try {
        await setupWorkspaceCredits(TEST_WORKSPACE_ID, 100);

        // Primer débito
        const { data: r1, error: e1 } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 10,
          p_idempotency_key: idempotencyKey,
          p_operation_id: null,
          p_source_preference: "lead_generation",
        });
        assert.ifError(e1);
        assert.strictEqual(Number(r1), 90);

        // Segundo débito con misma clave → idempotente, sin segundo débito
        const { data: r2, error: e2 } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 10,
          p_idempotency_key: idempotencyKey,
          p_operation_id: null,
          p_source_preference: "lead_generation",
        });
        assert.ifError(e2);
        assert.strictEqual(Number(r2), 90, "saldo debe seguir siendo 90");

        const eventCount = await countCreditEvents(TEST_WORKSPACE_ID, idempotencyKey);
        assert.strictEqual(eventCount, 1, "solo un evento de consumo");
      } finally {
        await cleanupTestData(idempotencyKey);
      }
    });

    it("misma clave con parámetros distintos → rechazado", async () => {
      if (skipIfNoCredentials()) return;

      const idempotencyKey = `integ-idem-diff-${Date.now()}`;

      try {
        await setupWorkspaceCredits(TEST_WORKSPACE_ID, 100);

        // Primer débito con 10 créditos
        const { error: e1 } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 10,
          p_idempotency_key: idempotencyKey,
          p_operation_id: null,
          p_source_preference: "lead_generation",
        });
        assert.ifError(e1);

        // Segundo intento con misma clave pero 20 créditos → rechazado
        const { error: e2 } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 20,
          p_idempotency_key: idempotencyKey,
          p_operation_id: null,
          p_source_preference: "lead_generation",
        });
        assert.ok(e2, "debe rechazar misma clave con parámetros distintos");

        // Saldo debe ser 90 (solo un débito de 10)
        const balance = await getWorkspaceBalance(TEST_WORKSPACE_ID);
        assert.strictEqual(balance, 90, "saldo debe ser 90 (solo un débito)");
      } finally {
        await cleanupTestData(idempotencyKey);
      }
    });
  });

  describe("Concurrencia", () => {
    it("dos operaciones simultáneas con claves diferentes → dos débitos independientes", async () => {
      if (skipIfNoCredentials()) return;

      const key1 = `integ-conc-1-${Date.now()}`;
      const key2 = `integ-conc-2-${Date.now()}`;

      try {
        await setupWorkspaceCredits(TEST_WORKSPACE_ID, 100);

        const [r1, r2] = await Promise.all([
          db!.rpc("consume_workspace_credits", {
            p_workspace_id: TEST_WORKSPACE_ID,
            p_user_id: TEST_USER_ID,
            p_amount: 10,
            p_idempotency_key: key1,
            p_operation_id: null,
            p_source_preference: "lead_generation",
          }),
          db!.rpc("consume_workspace_credits", {
            p_workspace_id: TEST_WORKSPACE_ID,
            p_user_id: TEST_USER_ID,
            p_amount: 10,
            p_idempotency_key: key2,
            p_operation_id: null,
            p_source_preference: "lead_generation",
          }),
        ]);

        assert.ifError(r1.error);
        assert.ifError(r2.error);

        const finalBalance = await getWorkspaceBalance(TEST_WORKSPACE_ID);
        assert.strictEqual(finalBalance, 80, "saldo final debe ser 80 (100 - 10 - 10)");

        const eventCount = await countCreditEvents(TEST_WORKSPACE_ID);
        // Solo los eventos de nuestras claves de prueba
        const relevantEvents = await countCreditEvents(TEST_WORKSPACE_ID, key1) +
                               await countCreditEvents(TEST_WORKSPACE_ID, key2);
        assert.strictEqual(relevantEvents, 2, "debe haber exactamente 2 eventos de consumo");
      } finally {
        await cleanupTestData(key1);
        await cleanupTestData(key2);
      }
    });

    it("misma clave concurrente → un solo débito (serialización)", async () => {
      if (skipIfNoCredentials()) return;

      const idempotencyKey = `integ-conc-same-${Date.now()}`;

      try {
        await setupWorkspaceCredits(TEST_WORKSPACE_ID, 100);

        // 5 llamadas simultáneas con misma clave
        const results = await Promise.allSettled(
          Array.from({ length: 5 }, () =>
            db!.rpc("consume_workspace_credits", {
              p_workspace_id: TEST_WORKSPACE_ID,
              p_user_id: TEST_USER_ID,
              p_amount: 10,
              p_idempotency_key: idempotencyKey,
              p_operation_id: null,
              p_source_preference: "lead_generation",
            })
          )
        );

        // Todas deben completarse sin error de BD
        const failed = results.filter((r) => r.status === "rejected");
        assert.strictEqual(failed.length, 0, "ninguna llamada concurrente debe fallar");

        const finalBalance = await getWorkspaceBalance(TEST_WORKSPACE_ID);
        assert.strictEqual(finalBalance, 90, "solo un débito de 10 (saldo 90)");

        const eventCount = await countCreditEvents(TEST_WORKSPACE_ID, idempotencyKey);
        assert.strictEqual(eventCount, 1, "solo un evento de consumo tras concurrencia");
      } finally {
        await cleanupTestData(idempotencyKey);
      }
    });
  });

  describe("Aislamiento multi-tenant", () => {
    it("usuario de workspace A no puede ver ni modificar créditos de workspace B", async () => {
      if (skipIfNoCredentials()) return;

      const workspaceB = "77777777-7777-7777-7777-777777777777";
      const idempotencyKey = `integ-isol-${Date.now()}`;

      try {
        // Crear workspace B con saldo 500
        await setupWorkspaceCredits(workspaceB, 500);

        // Usuario de ws1 intenta debitar de wsB → debe fallar (no es miembro de wsB)
        const { error } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: workspaceB,
          p_user_id: TEST_USER_ID,
          p_amount: 10,
          p_idempotency_key: idempotencyKey,
          p_operation_id: null,
          p_source_preference: "lead_generation",
        });

        assert.ok(error, "debe rechazar débito en workspace donde el usuario no es miembro");

        // Saldo de wsB debe permanecer inalterado
        const balanceB = await getWorkspaceBalance(workspaceB);
        assert.strictEqual(balanceB, 500, "saldo de wsB debe permanecer en 500");

        // Usuario de wsA puede debitar de wsA
        const { data: resultA, error: errorA } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 10,
          p_idempotency_key: `${idempotencyKey}-wsA`,
          p_operation_id: null,
          p_source_preference: "lead_generation",
        });
        assert.ifError(errorA);
        assert.strictEqual(Number(resultA), 90, "usuario de wsA puede debitar de wsA");

        const balanceA = await getWorkspaceBalance(TEST_WORKSPACE_ID);
        assert.strictEqual(balanceA, 90, "saldo de wsA debe ser 90");
      } finally {
        await cleanupTestData(idempotencyKey);
        await cleanupTestData(`${idempotencyKey}-wsA`);
      }
    });
  });

  describe("Ledger y trazabilidad", () => {
    it("evento de crédito vinculado a operación mediante idempotency_key", async () => {
      if (skipIfNoCredentials()) return;

      const idempotencyKey = `integ-ledger-${Date.now()}`;
      const operationId = `op-${Date.now()}`;

      try {
        await setupWorkspaceCredits(TEST_WORKSPACE_ID, 100);

        const { data: result, error } = await db!.rpc("consume_workspace_credits", {
          p_workspace_id: TEST_WORKSPACE_ID,
          p_user_id: TEST_USER_ID,
          p_amount: 5,
          p_idempotency_key: idempotencyKey,
          p_operation_id: operationId,
          p_source_preference: "lead_generation",
        });
        assert.ifError(error);

        // Verificar evento en credit_events
        const { data: events, error: eventsError } = await db!
          .from("credit_events")
          .select("idempotency_key, operation_id, type, amount, workspace_id, user_id, source, metadata")
          .eq("idempotency_key", idempotencyKey);

        assert.ifError(eventsError);
        assert.strictEqual(events.length, 1, "debe existir exactamente un evento");
        assert.strictEqual(events[0].type, "consume");
        assert.strictEqual(Number(events[0].amount), 5);
        assert.strictEqual(events[0].operation_id, operationId);
        assert.strictEqual(events[0].workspace_id, TEST_WORKSPACE_ID);
        assert.strictEqual(events[0].user_id, TEST_USER_ID);
      } finally {
        await cleanupTestData(idempotencyKey);
      }
    });
  });
});
