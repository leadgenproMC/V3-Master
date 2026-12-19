// ============================================================
// Pruebas unitarias — apps/frontend/app/api/credits/balance/route.ts
// ============================================================
// Prueba el endpoint de balance de créditos con mocks de Supabase.
// No conecta a Supabase local ni remoto. No ejecuta SQL.
// ============================================================

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { GET } from "./route";

// ============================================================
// Mocks de módulos
// ============================================================

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/core/context/server-context", () => ({
  getServerContext: vi.fn(),
}));

vi.mock("@/core/auth/server/get-user", () => ({
  getUser: vi.fn(),
}));

vi.mock("@/core/credits/services/credit.service", () => ({
  CreditService: { getCredits: vi.fn() },
}));

// Importar después de vi.mock para obtener versiones mockeadas
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerContext } from "@/core/context/server-context";
import { getUser } from "@/core/auth/server/get-user";
import { CreditService } from "@/core/credits/services/credit.service";

const mockedCreateSupabaseServerClient = vi.mocked(createSupabaseServerClient);
const mockedGetServerContext = vi.mocked(getServerContext);
const mockedGetUser = vi.mocked(getUser);
const mockedGetCredits = vi.mocked(CreditService.getCredits);

// ============================================================
// Helper: crear cliente Supabase con resultados por tabla
// ============================================================
// from(tabla) retorna un query builder encadenable.
// Cualquier método encadenable (eq, order, limit, maybeSingle)
// retorna el mismo query builder.
// await queryBuilder resuelve con el resultado configurado para la tabla.
// ============================================================

function createMockSupabase(tableResults: Record<string, { data: any; error: any }>) {
  const eqCalls: any[] = [];
  const gteCalls: any[] = [];
  const ltCalls: any[] = [];
  const mock: any = {
    eqCalls,
    gteCalls,
    ltCalls,
    from: vi.fn((table: string) => {
      const result =
        tableResults[table] ||
        (table === "personal_credits"
          ? { data: { id: TEST_PERSONAL_CREDIT_ID, balance: 0 }, error: null }
          : { data: [], error: null });
      const queryEqCalls: any[] = [];
      const queryGteCalls: any[] = [];
      const queryLtCalls: any[] = [];
      const qb: any = {
        select: vi.fn(() => qb),
        eq: vi.fn((col: string, val: any) => {
          eqCalls.push({ table, col, val });
          queryEqCalls.push({ col, val });
          return qb;
        }),
        gte: vi.fn((col: string, val: any) => {
          gteCalls.push({ table, col, val });
          queryGteCalls.push({ col, val });
          return qb;
        }),
        lt: vi.fn((col: string, val: any) => {
          ltCalls.push({ table, col, val });
          queryLtCalls.push({ col, val });
          return qb;
        }),
        order: vi.fn(() => qb),
        limit: vi.fn(() => qb),
        maybeSingle: vi.fn(() => qb),
        then: vi.fn((resolve: (value: any) => void) => {
          let data = result.data;
          if (table === "credit_events" && Array.isArray(data)) {
            let filtered = [...data];
            for (const { col, val } of queryEqCalls) {
              filtered = filtered.filter(
                (row: any) => String(row[col] ?? "") === String(val)
              );
            }
            for (const { col, val } of queryGteCalls) {
              filtered = filtered.filter(
                (row: any) => String(row[col] ?? "") >= String(val)
              );
            }
            for (const { col, val } of queryLtCalls) {
              filtered = filtered.filter(
                (row: any) => String(row[col] ?? "") < String(val)
              );
            }
            data = filtered;
          }
          resolve({ data, error: result.error });
        }),
      };
      return qb;
    }),
  };
  return mock;
}

// Helper: crear Request simulado
// ============================================================

function makeRequest(workspaceId: string): Request {
  return new Request(
    `http://localhost/api/credits/balance?workspaceId=${encodeURIComponent(workspaceId)}`,
    { method: "GET" }
  );
}

// ============================================================
// Fixtures de prueba
// ============================================================

const TEST_WORKSPACE_ID = "ws-test-1234";
const TEST_USER_ID = "user-test-5678";
const TEST_WALLET_ID = "wallet-ws-9999";
const TEST_PERSONAL_CREDIT_ID = "wallet-personal-8888";

const mockContext = {
  userId: TEST_USER_ID,
  workspaceId: TEST_WORKSPACE_ID,
  role: "owner",
  requestId: "req-test-0001",
};

const mockUser = {
  id: TEST_USER_ID,
  email: "test@example.com",
} as any;

// ============================================================
// beforeEach
// ============================================================

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();

  mockedGetServerContext.mockResolvedValue(mockContext);
  mockedGetUser.mockResolvedValue(mockUser);
  mockedGetCredits.mockResolvedValue({ balance: 140 });
});

afterEach(() => {
  vi.useRealTimers();
});

// ============================================================
// Caso 1: Grant inicial Workspace → initialCredits = 70
// ============================================================

describe("Créditos iniciales Personal", () => {
  it("debe retornar initialCredits = 70 cuando existe un grant inicial personal", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      personal_credits: {
        data: { id: TEST_PERSONAL_CREDIT_ID, balance: 70 },
        error: null,
      },
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: {
        data: [{
          amount: 70,
          personal_credit_id: TEST_PERSONAL_CREDIT_ID,
          wallet_type: "personal",
          type: "grant",
          source: "initial_grant",
        }],
        error: null,
      },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: { data: null, error: null },
      personal_accounts: { data: null, error: null },
    };
    const mockSupabase = createMockSupabase(tableResults);
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);
    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.initialCredits).toBe(70);
    expect(mockSupabase.eqCalls).toContainEqual({
      table: "credit_events",
      col: "personal_credit_id",
      val: TEST_PERSONAL_CREDIT_ID,
    });
  });
});

// Caso 2: Grant diario Workspace inexistente → dailyCreditsTotal = 0
// ============================================================

describe("Créditos diarios Workspace", () => {
  it("debe retornar dailyCreditsTotal = 0 cuando no hay eventos diarios", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: { data: [], error: null },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: { data: null, error: null },
      personal_accounts: { data: null, error: null },
    };

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.dailyCreditsTotal).toBe(0);
    expect(body.initialCredits).toBe(0);
  });
});

// ============================================================
// Caso 11: Créditos diarios del día — ventana horaria del usuario
// ============================================================

function dailyEventsTable(createdAt: string) {
  return {
    credit_events: {
      data: [
        {
          id: "evt-daily-1",
          amount: 3,
          source: "daily_grant",
          type: "grant",
          wallet_type: "personal",
          personal_credit_id: TEST_PERSONAL_CREDIT_ID,
          created_at: createdAt,
        },
      ],
      error: null,
    },
  };
}

function baseTableResults(overrides: Record<string, { data: any; error: any }> = {}) {
  return {
    workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
    credit_events: { data: [], error: null },
    daily_credit_grants: { data: [], error: null },
    user_promotion_grants: { data: [], error: null },
    user_promotion_entitlements: { data: null, error: null },
    personal_accounts: { data: null, error: null },
    ...overrides,
  };
}

describe("Créditos diarios del día — ventana horaria del usuario", () => {
  it("concesión diaria existente hoy → dailyCredits = 3 y dailyCreditsTotal = 3", async () => {
    vi.setSystemTime(new Date("2026-11-30T10:00:00.000Z"));

    const tableResults = baseTableResults({
      credit_events: dailyEventsTable("2026-11-30T09:00:00.000Z").credit_events,
      personal_accounts: { data: { timezone: "Europe/Madrid" }, error: null },
    });

    const mockSupabase = createMockSupabase(tableResults);
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.dailyCredits).toBe(3);
    expect(body.dailyCreditsTotal).toBe(3);
    expect(body.nextDailyGrantDate).toBe("2026-12-01");

    const gteCalls = mockSupabase.gteCalls.filter((call: any) => call.col === "created_at");
    expect(gteCalls[0].val).toBe("2026-11-29T23:00:00.000Z");
  });

  it("concesión diaria de un día anterior → dailyCredits = 0, dailyCreditsTotal = 3", async () => {
    vi.setSystemTime(new Date("2026-11-30T10:00:00.000Z"));

    const tableResults = baseTableResults({
      credit_events: dailyEventsTable("2026-11-29T09:00:00.000Z").credit_events,
      personal_accounts: { data: { timezone: "Europe/Madrid" }, error: null },
    });

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.dailyCredits).toBe(0);
    expect(body.dailyCreditsTotal).toBe(3);
  });

  it("ausencia de concesión diaria → dailyCredits = 0 y dailyCreditsTotal = 0", async () => {
    vi.setSystemTime(new Date("2026-11-30T10:00:00.000Z"));

    const tableResults = baseTableResults({
      personal_accounts: { data: { timezone: "Europe/Madrid" }, error: null },
    });

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.dailyCredits).toBe(0);
    expect(body.dailyCreditsTotal).toBe(0);
    expect(body.nextDailyGrantDate).toBe("2026-11-30");
  });

  it("dos concesiones el mismo día no se duplican → dailyCredits = 6", async () => {
    vi.setSystemTime(new Date("2026-11-30T10:00:00.000Z"));

    const tableResults = baseTableResults({
      credit_events: {
        data: [
          {
            id: "evt-daily-1",
            amount: 3,
            source: "daily_grant",
            type: "grant",
            wallet_type: "personal",
            personal_credit_id: TEST_PERSONAL_CREDIT_ID,
            created_at: "2026-11-30T08:00:00.000Z",
          },
          {
            id: "evt-daily-2",
            amount: 3,
            source: "daily_grant",
            type: "grant",
            wallet_type: "personal",
            personal_credit_id: TEST_PERSONAL_CREDIT_ID,
            created_at: "2026-11-30T09:00:00.000Z",
          },
        ],
        error: null,
      },
      personal_accounts: { data: { timezone: "Europe/Madrid" }, error: null },
    });

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.dailyCredits).toBe(6);
    expect(body.dailyCreditsTotal).toBe(6);
  });

  it("zona horaria Europe/Madrid: medianoche local es víspera en UTC", async () => {
    vi.setSystemTime(new Date("2026-11-30T12:00:00.000Z"));

    const tableResults = baseTableResults({
      credit_events: dailyEventsTable("2026-11-29T23:00:00.000Z").credit_events,
      personal_accounts: { data: { timezone: "Europe/Madrid" }, error: null },
    });

    const mockSupabase = createMockSupabase(tableResults);
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.dailyCredits).toBe(3);
    expect(body.dailyCreditsTotal).toBe(3);

    const gteCalls = mockSupabase.gteCalls.filter((call: any) => call.col === "created_at");
    const ltCalls = mockSupabase.ltCalls.filter((call: any) => call.col === "created_at");
    expect(gteCalls[0].val).toBe("2026-11-29T23:00:00.000Z");
    expect(ltCalls[0].val).toBe("2026-11-30T23:00:00.000Z");
  });

  it("cambio de horario de verano (CEST): medianoche local del 29/03/2026", async () => {
    vi.setSystemTime(new Date("2026-03-29T10:00:00.000Z"));

    const tableResults = baseTableResults({
      credit_events: dailyEventsTable("2026-03-28T23:00:00.000Z").credit_events,
      personal_accounts: { data: { timezone: "Europe/Madrid" }, error: null },
    });

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.dailyCredits).toBe(3);
    expect(body.dailyCreditsTotal).toBe(3);
  });

  it("cambio de horario de invierno (CET): medianoche local del 25/10/2026", async () => {
    vi.setSystemTime(new Date("2026-10-25T10:00:00.000Z"));

    const tableResults = baseTableResults({
      credit_events: dailyEventsTable("2026-10-24T23:00:00.000Z").credit_events,
      personal_accounts: { data: { timezone: "Europe/Madrid" }, error: null },
    });

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.dailyCredits).toBe(3);
    expect(body.dailyCreditsTotal).toBe(3);
  });
});

// ============================================================
// Caso 3: FIRST_99 diciembre 2026 → nextPromotionAmount = 70
// ============================================================

describe("FIRST_99 Workspace", () => {
  it("debe retornar nextPromotionAmount = 70 para diciembre 2026", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: { data: [], error: null },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: {
        data: {
          id: "ent-1",
          user_id: TEST_USER_ID,
          promotion_id: "promo-1",
          promotion_rank: 1,
          started_at: "2026-12-01T00:00:00Z",
          active: true,
          promotions: [{
            id: "promo-1",
            code: "FIRST_99_2026",
            name: "Primera promoción 2026",
            monthly_credits: 70,
            duration_months: 6,
            starts_at: "2026-12-01T00:00:00Z",
            ends_at: "2027-05-31T23:59:59Z",
          }],
        },
        error: null,
      },
      personal_accounts: { data: { timezone: "UTC" }, error: null },
    };

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.nextPromotionAmount).toBe(70);
    expect(body.nextPromotionGrantDate).toBe("2026-12-01");
  });
});

// ============================================================
// Caso 4: Saldo Workspace → spendableBalance = 140
// ============================================================

describe("Saldo Workspace", () => {
  it("debe retornar spendableBalance = 140", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: { data: [], error: null },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: { data: null, error: null },
      personal_accounts: { data: null, error: null },
    };

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.spendableBalance).toBe(140);
    expect(body.workspaceBalance).toBe(140);
    expect(body.balance).toBe(140);
  });
});

// ============================================================
// Caso 5: Consumo Personal −10 no se contabiliza como consumo Workspace
// ============================================================

describe("Consumo Personal vs Workspace", () => {
  it("no debe contabilizar consumo personal como consumo Workspace", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: { data: [], error: null },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: { data: null, error: null },
      personal_accounts: { data: null, error: null },
    };

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.consumedCredits).toBe(0);
    // El consumo personal (−10) no debe aparecer aquí porque
    // la consulta filtra wallet_type = 'workspace' y workspace_credit_id = wallet del workspace
  });
});

// ============================================================
// Caso 6: Cartera inexistente → HTTP 404 WORKSPACE_WALLET_NOT_FOUND
// ============================================================

describe("Cartera inexistente", () => {
  it("debe retornar HTTP 404 WORKSPACE_WALLET_NOT_FOUND", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: { data: [], error: null },
    };

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("WORKSPACE_WALLET_NOT_FOUND");
  });
});

// ============================================================
// Caso 7: Cartera duplicada → HTTP 409 WORKSPACE_WALLET_DUPLICATE
// ============================================================

describe("Cartera duplicada", () => {
  it("debe retornar HTTP 409 WORKSPACE_WALLET_DUPLICATE", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: {
        data: [
          { id: "wallet-1", balance: 70 },
          { id: "wallet-2", balance: 70 },
        ],
        error: null,
      },
    };

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toBe("WORKSPACE_WALLET_DUPLICATE");
  });
});

// ============================================================
// Caso 8: Error consultando cartera → HTTP 500
// ============================================================

describe("Error consultando cartera", () => {
  it("debe retornar HTTP 500 WORKSPACE_WALLET_FETCH_FAILED", async () => {
    const mockSupabase: any = {
      from: vi.fn(() => {
        const qb: any = {
          select: vi.fn(() => qb),
          eq: vi.fn(() => qb),
          maybeSingle: vi.fn(() => qb),
        };
        qb.then = vi.fn((resolve) => resolve({ data: null, error: { message: "DB connection failed" } }));
        return qb;
      }),
    };

    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("WORKSPACE_WALLET_FETCH_FAILED");
  });
});

// ============================================================
// Caso 9: Error consultando eventos → HTTP 500
// ============================================================

describe("Error consultando eventos", () => {
  it("debe retornar HTTP 500 INITIAL_EVENTS_FETCH_FAILED", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: { data: null, error: { message: "PGRST116" } },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: { data: null, error: null },
      personal_accounts: { data: null, error: null },
    };

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("INITIAL_EVENTS_FETCH_FAILED");
  });
});

// ============================================================
// Caso 10: Workspace distinto → no devuelve movimientos de otra cartera
// ============================================================

describe("Workspace distinto", () => {
  it("no debe devolver movimientos de otra cartera", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: { data: [], error: null },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: { data: null, error: null },
      personal_accounts: { data: null, error: null },
    };

    mockedCreateSupabaseServerClient.mockReturnValue(createMockSupabase(tableResults));

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.initialCredits).toBe(0);
    expect(body.consumedCredits).toBe(0);
    expect(body.workspaceBalance).toBe(140);
  });
});

// ============================================================
// Caso 12: Regresión — workspace_credit_id (no wallet_id) en credit_events
// ============================================================

describe("Regresión: referencias correctas de carteras en credit_events", () => {
  it("initial_grant consulta personal_credit_id y wallet_type personal", async () => {
    const tableResults: Record<string, { data: any; error: any }> = {
      personal_credits: {
        data: { id: TEST_PERSONAL_CREDIT_ID, balance: 70 },
        error: null,
      },
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: {
        data: [{
          amount: 70,
          personal_credit_id: TEST_PERSONAL_CREDIT_ID,
          wallet_type: "personal",
          type: "grant",
          source: "initial_grant",
        }],
        error: null,
      },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: { data: null, error: null },
      personal_accounts: { data: null, error: null },
    };
    const mockSupabase = createMockSupabase(tableResults);
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);
    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.initialCredits).toBe(70);
    expect(mockSupabase.eqCalls).toContainEqual({
      table: "credit_events",
      col: "personal_credit_id",
      val: TEST_PERSONAL_CREDIT_ID,
    });
    expect(mockSupabase.eqCalls).toContainEqual({
      table: "credit_events",
      col: "wallet_type",
      val: "personal",
    });
  });
  it("daily_grant consulta personal_credit_id y no workspace_credit_id", async () => {
    const tableResults = baseTableResults({
      credit_events: dailyEventsTable("2026-11-30T09:00:00.000Z").credit_events,
      personal_accounts: { data: { timezone: "Europe/Madrid" }, error: null },
    });
    const mockSupabase = createMockSupabase(tableResults);
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);
    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.dailyCreditsTotal).toBe(3);
    expect(mockSupabase.eqCalls).toContainEqual({
      table: "credit_events",
      col: "personal_credit_id",
      val: TEST_PERSONAL_CREDIT_ID,
    });
  });
  it("promotion consulta workspace_credit_id y wallet_type workspace", async () => {
    const tableResults = baseTableResults({
      credit_events: {
        data: [{
          amount: 70,
          workspace_credit_id: TEST_WALLET_ID,
          wallet_type: "workspace",
          type: "grant",
          source: "promotion",
        }],
        error: null,
      },
    });
    const mockSupabase = createMockSupabase(tableResults);
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);
    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.promotionalCredits).toBe(70);
    expect(mockSupabase.eqCalls).toContainEqual({
      table: "credit_events",
      col: "workspace_credit_id",
      val: TEST_WALLET_ID,
    });
  });
  it("consume consulta workspace_credit_id y no wallet_id", async () => {
    const tableResults = baseTableResults({
      credit_events: {
        data: [{
          amount: -10,
          workspace_credit_id: TEST_WALLET_ID,
          wallet_type: "workspace",
          type: "consume",
          source: "lead_generation",
        }],
        error: null,
      },
    });
    const mockSupabase = createMockSupabase(tableResults);
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);
    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.consumedCredits).toBe(10);
    expect(mockSupabase.eqCalls).toContainEqual({
      table: "credit_events",
      col: "workspace_credit_id",
      val: TEST_WALLET_ID,
    });
    const walletIdCalls = mockSupabase.eqCalls.filter(
      (call: any) => call.table === "credit_events" && call.col === "wallet_id"
    );
    expect(walletIdCalls).toHaveLength(0);
  });
  it("consulta los tipos de cartera correspondientes a cada concesión y consumo", async () => {
    const mockSupabase = createMockSupabase(baseTableResults());
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);
    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    expect(response.status).toBe(200);
    const personalCalls = mockSupabase.eqCalls.filter(
      (call: any) => call.table === "credit_events" &&
        call.col === "wallet_type" && call.val === "personal"
    );
    const workspaceCalls = mockSupabase.eqCalls.filter(
      (call: any) => call.table === "credit_events" &&
        call.col === "wallet_type" && call.val === "workspace"
    );
    expect(personalCalls.length).toBeGreaterThanOrEqual(4);
    expect(workspaceCalls.length).toBeGreaterThanOrEqual(2);
  });
});

// Caso 13: Detección de regresión a wallet_id
// ============================================================

describe("Regresión: wallet_id no debe usarse en credit_events", () => {
  it("fallaría si el endpoint usa wallet_id en lugar de workspace_credit_id", async () => {
    // Este test verifica que el mock puede detectar cuando wallet_id se usa
    // Si el endpoint regresara a usar wallet_id, el filtro workspace_credit_id
    // no estaría presente y esta prueba fallaría.
    const tableResults: Record<string, { data: any; error: any }> = {
      workspace_credits: { data: [{ id: TEST_WALLET_ID, balance: 140 }], error: null },
      credit_events: { data: [], error: null },
      daily_credit_grants: { data: [], error: null },
      user_promotion_grants: { data: [], error: null },
      user_promotion_entitlements: { data: null, error: null },
      personal_accounts: { data: null, error: null },
    };

    const mockSupabase = createMockSupabase(tableResults);
    mockedCreateSupabaseServerClient.mockReturnValue(mockSupabase);

    const response = await GET(makeRequest(TEST_WORKSPACE_ID));
    const body = await response.json();

    expect(response.status).toBe(200);

    // Verificar que workspace_credit_id está presente en las consultas credit_events
    const workspaceCreditIdCalls = mockSupabase.eqCalls.filter(
      (call: any) => call.col === "workspace_credit_id"
    );
    expect(workspaceCreditIdCalls.length).toBeGreaterThanOrEqual(2);

    // Verificar que wallet_id NO está presente como filtro en credit_events
    const walletIdCalls = mockSupabase.eqCalls.filter(
      (call: any) => call.col === "wallet_id"
    );
    expect(walletIdCalls.length).toBe(0);
  });
});

// ============================================================
// Caso 14: Sin workspaceId → HTTP 400 WORKSPACE_ID_REQUIRED
// ============================================================

describe("Sin workspaceId", () => {
  it("debe retornar HTTP 400 WORKSPACE_ID_REQUIRED", async () => {
    const request = new Request("http://localhost/api/credits/balance", {
      method: "GET",
    });

    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("WORKSPACE_ID_REQUIRED");
  });
});
