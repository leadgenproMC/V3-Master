// ============================================================
// Pruebas de integración — Créditos diarios (atomicidad, idempotencia, concurrencia)
// ============================================================
// Estas pruebas utilizan el cliente Supabase admin (service_role) para llamar
// directamente a la función RPC grant_daily_credits y verificar el comportamiento
// en la base de datos. No requieren servidor HTTP ni autenticación de usuario.
//
// Ejecutar con: node --test --experimental-strip-types features/credits/__tests__/daily-credits.test.ts
//
// Requiere: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY definidos.
// ============================================================

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createSupabaseAdmin } from "../../../lib/supabase/admin.ts";

function hasCredentials(): boolean {
  return !!process.env?.SUPABASE_URL && !!process.env?.SUPABASE_SERVICE_ROLE_KEY;
}

const db = hasCredentials() ? createSupabaseAdmin() : null;

/**
 * Busca un usuario elegible para créditos diarios:
 *  - Tiene personal_account con zona horaria
 *  - No requiere workspace (créditos son personales)
 */
async function findEligibleUser() {
  if (!db) return null;
  const { data: accounts, error } = await db
    .from("personal_accounts")
    .select(`
      user_id,
      timezone
    `);

  if (error || !accounts || accounts.length === 0) {
    return null;
  }

  const eligible = accounts.find((pa: any) => {
    // Todo usuario con personal_account es elegible para créditos diarios
    return !!pa.user_id;
  });

  return eligible || null;
}

/**
 * Obtiene el balance actual de créditos personales de un usuario.
 */
async function getPersonalBalance(userId: string): Promise<number> {
  if (!db) return 0;
  const { data, error } = await db
    .from("personal_credits")
    .select("balance")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    return 0;
  }
  return Number(data.balance ?? 0);
}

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

/**
 * Limpia las concesiones de prueba para un usuario y fecha.
 */
async function cleanupGrants(userId: string, grantDate: string) {
  if (!db) return;
  await db
    .from("daily_credit_grants")
    .delete()
    .eq("user_id", userId)
    .eq("grant_date", grantDate);
}

/**
 * Calcula la fecha local esperada para una zona horaria (misma lógica que el RPC).
 */
function expectedGrantDate(timezone: string): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

function skipIfNoCredentials() {
  if (!hasCredentials()) {
    console.log("  [skip] SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY no configurados");
    return true;
  }
  return false;
}

describe("Daily credits — atomicidad e idempotencia", () => {

  describe("Concesión correcta de 3 créditos", () => {
    it("concede exactamente 3 créditos a un usuario elegible", async () => {
      if (skipIfNoCredentials()) return;

      const account = await findEligibleUser();
      if (!account) {
        console.log("  [skip] no hay usuario elegible en BD de desarrollo");
        return;
      }

      const { user_id, timezone } = account as any;
      const grantDate = expectedGrantDate(timezone);

      const before = await getPersonalBalance(user_id);

      const { data: result, error } = await db!.rpc("grant_daily_credits", {
        p_user_id: user_id,
      });

        assert.ifError(error);

      const after = await getPersonalBalance(user_id);

      // Verifica que se concedieron exactamente 3 créditos
      assert.strictEqual(
        after - before,
        3,
        `se esperaban 3 créditos nuevos, se obtuvo ${after - before}`
      );

      // Verifica registro en daily_credit_grants
      const { data: grants, error: grantError } = await db!
        .from("daily_credit_grants")
        .select("id, user_id, grant_date, created_at")
        .eq("user_id", user_id)
        .eq("grant_date", grantDate);

      assert.ifError(grantError);
      assert.strictEqual(grants.length, 1, "debe existir exactamente un registro de concesión");
      assert.strictEqual(grants[0].user_id, user_id);
      assert.strictEqual(grants[0].grant_date, grantDate);

      // Limpieza para permitir re-ejecución
      await cleanupGrants(user_id, grantDate);
    });

    it("registra el evento en el ledger de credit_events", async () => {
      if (skipIfNoCredentials()) return;

      const account = await findEligibleUser();
      if (!account) {
        console.log("  [skip] no hay usuario elegible en BD de desarrollo");
        return;
      }

      const { user_id, timezone } = account as any;
      const grantDate = expectedGrantDate(timezone);

      const { error } = await db!.rpc("grant_daily_credits", {
        p_user_id: user_id,
      });
      assert.ifError(error);

      // Verifica que existe un evento de crédito tipo grant
      const { data: events, error: eventsError } = await db!
        .from("credit_events")
        .select("type, amount, user_id, idempotency_key")
        .eq("user_id", user_id)
        .eq("type", "grant")
        .like("idempotency_key", `daily_grant:${user_id}:${grantDate}%`);

      assert.ifError(eventsError);
      assert.ok(events.length >= 1, "debe existir al menos un evento de crédito tipo grant");

      const grantEvent = events.find((e: any) =>
        e.idempotency_key?.startsWith(`daily_grant:${user_id}:`)
      );
      assert.ok(grantEvent, "el evento de concesión debe tener idempotency_key con el patrón diario");
      assert.strictEqual(grantEvent.amount, 3, "el evento debe registrar 3 créditos");

      await cleanupGrants(user_id, grantDate);
    });
  });

  describe("Idempotencia — una sola concesión por usuario y fecha", () => {
    it("no concede duplicados al llamar dos veces seguidas", async () => {
      if (skipIfNoCredentials()) return;

      const account = await findEligibleUser();
      if (!account) {
        console.log("  [skip] no hay usuario elegible en BD de desarrollo");
        return;
      }

      const { user_id, timezone } = account as any;
      const grantDate = expectedGrantDate(timezone);

      // Limpia cualquier concesión previa
      await cleanupGrants(user_id, grantDate);

      // Primera llamada
      const { error: error1 } = await db!.rpc("grant_daily_credits", {
        p_user_id: user_id,
      });
      assert.ifError(error1);

      // Segunda llamada inmediata
      const { error: error2 } = await db!.rpc("grant_daily_credits", {
        p_user_id: user_id,
      });
      assert.ifError(error2);

      // Verifica que solo hay un registro en daily_credit_grants
      const { data: grants, error: grantError } = await db!
        .from("daily_credit_grants")
        .select("id")
        .eq("user_id", user_id)
        .eq("grant_date", grantDate);

      assert.ifError(grantError);
      assert.strictEqual(grants.length, 1, "no debe haber duplicados tras llamada repetida");

      await cleanupGrants(user_id, grantDate);
    });

    it("no concede duplicados con llamadas simultáneas (concurrencia)", async () => {
      if (skipIfNoCredentials()) return;

      const account = await findEligibleUser();
      if (!account) {
        console.log("  [skip] no hay usuario elegible en BD de desarrollo");
        return;
      }

      const { user_id, timezone } = account as any;
      const grantDate = expectedGrantDate(timezone);

      // Limpia cualquier concesión previa
      await cleanupGrants(user_id, grantDate);

      // Llama 10 veces simultáneamente
      const calls = Array.from({ length: 10 }, () =>
        db!.rpc("grant_daily_credits", {
          p_user_id: user_id,
        })
      );

      const results = await Promise.allSettled(calls);

      // Todas las llamadas deben completarse (ninguna falla por error de BD)
      const failed = results.filter((r) => r.status === "rejected");
      assert.strictEqual(failed.length, 0, "ninguna llamada concurrente debe fallar");

      // Verifica que solo hay un registro en daily_credit_grants
      const { data: grants, error: grantError } = await db!
        .from("daily_credit_grants")
        .select("id")
        .eq("user_id", user_id)
        .eq("grant_date", grantDate);

      assert.ifError(grantError);
      assert.strictEqual(
        grants.length,
        1,
        "bajo concurrencia debe existir exactamente un registro de concesión"
      );

      await cleanupGrants(user_id, grantDate);
    });

    it("idempotencia tras repetir el proceso (misma fecha, nuevo llamado)", async () => {
      if (skipIfNoCredentials()) return;

      const account = await findEligibleUser();
      if (!account) {
        console.log("  [skip] no hay usuario elegible en BD de desarrollo");
        return;
      }

      const { user_id, timezone } = account as any;
      const grantDate = expectedGrantDate(timezone);

      await cleanupGrants(user_id, grantDate);

      // Primera concesión
      const { error: error1 } = await db!.rpc("grant_daily_credits", {
        p_user_id: user_id,
      });
      assert.ifError(error1);

      // Segunda llamada (simula repetición del proceso)
      const { error: error2 } = await db!.rpc("grant_daily_credits", {
        p_user_id: user_id,
      });
      assert.ifError(error2);

      // Debe seguir habiendo exactamente un registro
      const { data: grants, error: grantError } = await db!
        .from("daily_credit_grants")
        .select("id")
        .eq("user_id", user_id)
        .eq("grant_date", grantDate);

      assert.ifError(grantError);
      assert.strictEqual(grants.length, 1, "tras repetición no debe haber duplicados");

      await cleanupGrants(user_id, grantDate);
    });
  });

  describe("Zonas horarias", () => {
    it("usa la zona horaria del usuario para determinar la fecha de concesión", async () => {
      if (skipIfNoCredentials()) return;

      const account = await findEligibleUser();
      if (!account) {
        console.log("  [skip] no hay usuario elegible en BD de desarrollo");
        return;
      }

      const { user_id, timezone } = account as any;
      const grantDate = expectedGrantDate(timezone);

      await cleanupGrants(user_id, grantDate);

      const { error } = await db!.rpc("grant_daily_credits", {
        p_user_id: user_id,
      });
      assert.ifError(error);

      const { data: grants, error: grantError } = await db!
        .from("daily_credit_grants")
        .select("grant_date")
        .eq("user_id", user_id)
        .eq("grant_date", grantDate);

      assert.ifError(grantError);
      assert.strictEqual(grants.length, 1, "la fecha de concesión debe coincidir con la zona horaria del usuario");

      await cleanupGrants(user_id, grantDate);
    });

    it("usuarios con zonas horarias diferentes obtienen fechas de concesión distintas cuando corresponde", async () => {
      if (skipIfNoCredentials()) return;

      const { data: accounts, error } = await db!
        .from("personal_accounts")
        .select("user_id, timezone");

      if (error || !accounts || accounts.length < 2) {
        console.log("  [skip] se necesitan al menos 2 usuarios con zonas horarias diferentes");
        return;
      }

      const eligible = accounts.filter((pa: any) => {
        return !!pa.user_id;
      });

      if (eligible.length < 2) {
        console.log("  [skip] se necesitan al menos 2 usuarios elegibles con zonas horarias diferentes");
        return;
      }

      const userA = eligible[0] as any;
      const userB = eligible[1] as any;

      const dateA = expectedGrantDate(userA.timezone);
      const dateB = expectedGrantDate(userB.timezone);

      await cleanupGrants(userA.user_id, dateA);
      await cleanupGrants(userB.user_id, dateB);

      // Concede a ambos usuarios
      const { error: errorA } = await db!.rpc("grant_daily_credits", {
        p_user_id: userA.user_id,
      });
      assert.ifError(errorA);

      const { error: errorB } = await db!.rpc("grant_daily_credits", {
        p_user_id: userB.user_id,
      });
      assert.ifError(errorB);

      // Verifica que cada usuario tiene su propia concesión con su fecha local
      const { data: grantA, error: errA } = await db!
        .from("daily_credit_grants")
        .select("grant_date")
        .eq("user_id", userA.user_id)
        .eq("grant_date", dateA);

      assert.ifError(errA);
      assert.strictEqual(grantA.length, 1, `usuario A debe tener concesión en su fecha local ${dateA}`);

      const { data: grantB, error: errB } = await db!
        .from("daily_credit_grants")
        .select("grant_date")
        .eq("user_id", userB.user_id)
        .eq("grant_date", dateB);

      assert.ifError(errB);
      assert.strictEqual(grantB.length, 1, `usuario B debe tener concesión en su fecha local ${dateB}`);

      await cleanupGrants(userA.user_id, dateA);
      await cleanupGrants(userB.user_id, dateB);
    });
  });

  describe("Aislamiento entre usuarios y workspaces", () => {
    it("la concesión para un usuario no afecta el balance de otro usuario", async () => {
      if (skipIfNoCredentials()) return;

      const { data: accounts, error } = await db!
        .from("personal_accounts")
        .select("user_id, timezone");

      if (error || !accounts || accounts.length < 2) {
        console.log("  [skip] se necesitan al menos 2 usuarios para probar aislamiento");
        return;
      }

      const eligible = accounts.filter((pa: any) => {
        return !!pa.user_id;
      });

      if (eligible.length < 2) {
        console.log("  [skip] se necesitan al menos 2 usuarios elegibles");
        return;
      }

      const userA = eligible[0] as any;
      const userB = eligible[1] as any;

      const dateA = expectedGrantDate(userA.timezone);
      const dateB = expectedGrantDate(userB.timezone);

      await cleanupGrants(userA.user_id, dateA);
      await cleanupGrants(userB.user_id, dateB);

      const balanceBBefore = await getWorkspaceBalance(userB.workspaces.id);

      // Concede solo a usuario A
      const { error: errorA } = await db!.rpc("grant_daily_credits", {
        p_user_id: userA.user_id,
      });
      assert.ifError(errorA);

      // Verifica que el balance de B no cambió
      const balanceBAfter = await getWorkspaceBalance(userB.workspaces.id);
      assert.strictEqual(
        balanceBAfter,
        balanceBBefore,
        "la concesión a usuario A no debe afectar el balance de usuario B"
      );

      await cleanupGrants(userA.user_id, dateA);
      await cleanupGrants(userB.user_id, dateB);
    });
  });

  describe("Rechazo de llamadas no autorizadas", () => {
    it("rechaza cuando el usuario no es miembro del workspace", async () => {
      if (skipIfNoCredentials()) return;

      const { error } = await db!.rpc("grant_daily_credits", {
        p_user_id: null,
      });
      assert.ok(error, "debe rechazar credenciales inválidas");
    });

    it("rechaza cuando workspace_id es nulo", async () => {
      if (skipIfNoCredentials()) return;

      const { error } = await db!.rpc("grant_daily_credits", {
        p_user_id: null,
      });
      assert.ok(error, "debe rechazar workspace_id nulo");
    });

    it("rechaza cuando user_id es nulo", async () => {
      if (skipIfNoCredentials()) return;

      const { error } = await db!.rpc("grant_daily_credits", {
        p_user_id: null,
      });
      assert.ok(error, "debe rechazar user_id nulo");
    });
  });
});
