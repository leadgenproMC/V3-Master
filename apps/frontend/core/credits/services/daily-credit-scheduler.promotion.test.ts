import { beforeEach, describe, expect, it, vi } from "vitest";
const {
  createSupabaseAdmin,
  from,
  rpc,
  queryState,
} = vi.hoisted(() => ({
  createSupabaseAdmin: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  queryState: {
    data: [] as unknown[] | null,
    error: null as unknown,
  },
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin,
}));
import { DailyCreditScheduler } from "./daily-credit-scheduler.service";
beforeEach(() => {
  vi.clearAllMocks();
  queryState.data = [];
  queryState.error = null;
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    then: (
      resolve: (value: unknown) => unknown,
      reject?: (reason: unknown) => unknown
    ) => Promise.resolve({
      data: queryState.data,
      error: queryState.error,
    }).then(resolve, reject),
  };
  from.mockReturnValue(builder);
  rpc.mockResolvedValue({ data: 73, error: null });
  createSupabaseAdmin.mockReturnValue({
    from,
    rpc,
  });
});
describe("DailyCreditScheduler.runPromotionGrants", () => {
  it("procesa exclusivamente las concesiones FIRST_99_2026 activas", async () => {
    queryState.data = [
      { user_id: "user-1", workspace_id: "workspace-1" },
      { user_id: "user-2", workspace_id: "workspace-2" },
    ];
    const result = await DailyCreditScheduler.runPromotionGrants();
    expect(from).toHaveBeenCalledWith("user_promotion_entitlements");
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledWith(
      "grant_promotion_monthly_credits",
      {
        p_user_id: "user-1",
        p_workspace_id: "workspace-1",
      }
    );
    expect(result).toEqual({
      processed: 2,
      rpcSucceeded: 2,
      errors: [],
    });
    expect(
      rpc.mock.calls.some(([name]) => name === "grant_daily_credits")
    ).toBe(false);
  });
  it("elimina parejas usuario/workspace duplicadas", async () => {
    queryState.data = [
      { user_id: "user-1", workspace_id: "workspace-1" },
      { user_id: "user-1", workspace_id: "workspace-1" },
      { user_id: "user-1", workspace_id: "workspace-2" },
    ];
    const result = await DailyCreditScheduler.runPromotionGrants();
    expect(result.processed).toBe(2);
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("registra errores individuales y continúa con las demás promociones", async () => {
    queryState.data = [
      { user_id: "user-1", workspace_id: "workspace-1" },
      { user_id: "user-2", workspace_id: "workspace-2" },
    ];
    rpc.mockImplementation(async (_name: string, args: { p_user_id: string }) => {
      if (args.p_user_id === "user-1") {
        return {
          data: null,
          error: { message: "promotion failed" },
        };
      }
      return { data: 73, error: null };
    });
    const result = await DailyCreditScheduler.runPromotionGrants();
    expect(result.processed).toBe(2);
    expect(result.rpcSucceeded).toBe(1);
    expect(result.errors).toEqual([
      {
        userId: "user-1",
        workspaceId: "workspace-1",
        error: "promotion failed",
      },
    ]);
  });
  it("rechaza el proceso si falla la lectura de concesiones", async () => {
    queryState.error = new Error("promotion query failed");
    await expect(
      DailyCreditScheduler.runPromotionGrants()
    ).rejects.toThrow("promotion query failed");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("no ejecuta RPC si no existen concesiones activas", async () => {
    const result = await DailyCreditScheduler.runPromotionGrants();
    expect(result).toEqual({
      processed: 0,
      rpcSucceeded: 0,
      errors: [],
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});