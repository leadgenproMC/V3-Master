import { beforeEach, describe, expect, it, vi } from "vitest";
const {
  createSupabaseAdmin,
  from,
  rpc,
  gt,
  queryState,
} = vi.hoisted(() => ({
  createSupabaseAdmin: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  gt: vi.fn(),
  queryState: {
    pages: [] as unknown[],
    nextPageIndex: 0,
  },
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin,
}));
import { DailyCreditScheduler } from "./daily-credit-scheduler.service";
function createQueryBuilder() {
  const pageIndex = queryState.nextPageIndex++;
  const builder = {
    select: vi.fn(() => builder),
    order: vi.fn(() => builder),
    gt: vi.fn((...args: unknown[]) => {
      gt(...args);
      return builder;
    }),
    limit: vi.fn(() => builder),
    then: (
      resolve: (value: unknown) => unknown,
      reject?: (reason: unknown) => unknown
    ) => Promise.resolve(
      queryState.pages[pageIndex] ?? {
        data: [],
        error: null,
      }
    ).then(resolve, reject),
  };
  return builder;
}
beforeEach(() => {
  vi.clearAllMocks();
  queryState.pages = [{ data: [], error: null }];
  queryState.nextPageIndex = 0;
  from.mockImplementation(() => createQueryBuilder());
  rpc.mockResolvedValue({ data: 73, error: null });
  createSupabaseAdmin.mockReturnValue({
    from,
    rpc,
  });
});
describe("DailyCreditScheduler.runDailyGrants", () => {
  it("procesa cuentas B2C y B2B con concesión diaria personal", async () => {
    queryState.pages = [{
      data: [
        { user_id: "user-b2c" },
        { user_id: "user-b2b" },
      ],
      error: null,
    }];
    const result = await DailyCreditScheduler.runDailyGrants();
    expect(result.processed).toBe(2);
    expect(result.granted).toBe(2);
    expect(result.skipped).toBe(0);
    expect(result.errors).toEqual([]);
    expect(from).toHaveBeenCalledWith("personal_accounts");
    expect(rpc).toHaveBeenCalledWith(
      "grant_daily_credits",
      { p_user_id: "user-b2c" }
    );
    expect(rpc).toHaveBeenCalledWith(
      "grant_daily_credits",
      { p_user_id: "user-b2b" }
    );
  });
  it("deduplica usuarios para impedir llamadas diarias repetidas", async () => {
    queryState.pages = [{
      data: [
        { user_id: "user-1" },
        { user_id: "user-1" },
        { user_id: "user-2" },
        { user_id: null },
        { user_id: "" },
      ],
      error: null,
    }];
    const result = await DailyCreditScheduler.runDailyGrants();
    expect(result.processed).toBe(2);
    expect(result.granted).toBe(2);
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("lee todas las páginas mediante cursor", async () => {
    const firstPage = Array.from(
      { length: 1000 },
      (_, index) => ({
        user_id: `user-${String(index).padStart(4, "0")}`,
      })
    );
    queryState.pages = [
      { data: firstPage, error: null },
      { data: [{ user_id: "user-1000" }], error: null },
    ];
    const result = await DailyCreditScheduler.runDailyGrants();
    expect(result.processed).toBe(1001);
    expect(result.granted).toBe(1001);
    expect(gt).toHaveBeenCalledWith("user_id", "user-0999");
    expect(rpc).toHaveBeenCalledTimes(1001);
  });
  it("no inicia concesiones si falla una página posterior", async () => {
    const firstPage = Array.from(
      { length: 1000 },
      (_, index) => ({
        user_id: `user-${String(index).padStart(4, "0")}`,
      })
    );
    queryState.pages = [
      { data: firstPage, error: null },
      {
        data: null,
        error: new Error("second page query failed"),
      },
    ];
    await expect(
      DailyCreditScheduler.runDailyGrants()
    ).rejects.toThrow("second page query failed");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("continúa si una RPC diaria devuelve error", async () => {
    queryState.pages = [{
      data: [
        { user_id: "user-1" },
        { user_id: "user-2" },
      ],
      error: null,
    }];
    rpc
      .mockResolvedValueOnce({
        data: null,
        error: { message: "daily grant failed" },
      })
      .mockResolvedValueOnce({
        data: 73,
        error: null,
      });
    const result = await DailyCreditScheduler.runDailyGrants();
    expect(result.processed).toBe(2);
    expect(result.granted).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.errors).toContainEqual({
      userId: "user-1",
      error: "daily grant failed",
    });
  });
  it("no consulta promociones ni ejecuta RPC promocionales", async () => {
    const result = await DailyCreditScheduler.runDailyGrants();
    expect(result.processed).toBe(0);
    expect(result.granted).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.errors).toEqual([]);
    expect(from).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledWith("personal_accounts");
    expect(rpc).not.toHaveBeenCalled();
  });
});