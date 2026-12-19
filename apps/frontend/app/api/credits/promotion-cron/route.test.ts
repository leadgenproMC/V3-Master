import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { runPromotionGrants } = vi.hoisted(() => ({
  runPromotionGrants: vi.fn(),
}));
vi.mock("@/core/credits/services/daily-credit-scheduler.service", () => ({
  DailyCreditScheduler: {
    runPromotionGrants,
  },
}));
import { POST } from "./route";
const originalCronSecret = process.env.CRON_SECRET;
const successfulResult = {
  processed: 3,
  rpcSucceeded: 3,
  errors: [],
};
function makeRequest(authorization?: string) {
  return new Request(
    "http://localhost/api/credits/promotion-cron",
    {
      method: "POST",
      headers: authorization ? { authorization } : {},
    }
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRON_SECRET = "test-cron-secret";
  runPromotionGrants.mockResolvedValue(successfulResult);
});
afterEach(() => {
  if (originalCronSecret === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = originalCronSecret;
  }
  vi.restoreAllMocks();
});
describe("promotion-cron route", () => {
  it("sin CRON_SECRET configurado devuelve 401", async () => {
    delete process.env.CRON_SECRET;
    const response = await POST(
      makeRequest("Bearer test-cron-secret")
    );
    expect(response.status).toBe(401);
    expect(runPromotionGrants).not.toHaveBeenCalled();
  });
  it("sin Authorization devuelve 401", async () => {
    const response = await POST(makeRequest());
    expect(response.status).toBe(401);
    expect(runPromotionGrants).not.toHaveBeenCalled();
  });
  it("rechaza el secreto sin el esquema Bearer", async () => {
    const response = await POST(makeRequest("test-cron-secret"));
    expect(response.status).toBe(401);
    expect(runPromotionGrants).not.toHaveBeenCalled();
  });
  it("rechaza un esquema de autorización distinto de Bearer", async () => {
    const response = await POST(makeRequest("Basic test-cron-secret"));
    expect(response.status).toBe(401);
    expect(runPromotionGrants).not.toHaveBeenCalled();
  });  it("con secreto incorrecto devuelve 401", async () => {
    const response = await POST(
      makeRequest("Bearer wrong-secret")
    );
    expect(response.status).toBe(401);
    expect(runPromotionGrants).not.toHaveBeenCalled();
  });
  it("autorizado y sin errores devuelve 200", async () => {
    const response = await POST(
      makeRequest("Bearer test-cron-secret")
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(runPromotionGrants).toHaveBeenCalledTimes(1);
    expect(body).toEqual({
      ok: true,
      promotionProcessed: 3,
      promotionRpcSucceeded: 3,
      promotionErrors: [],
    });
  });
  it("sin promociones activas devuelve 200 sin ejecutar concesiones", async () => {
    runPromotionGrants.mockResolvedValueOnce({
      processed: 0,
      rpcSucceeded: 0,
      errors: [],
    });
    const response = await POST(
      makeRequest("Bearer test-cron-secret")
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toEqual({
      ok: true,
      promotionProcessed: 0,
      promotionRpcSucceeded: 0,
      promotionErrors: [],
    });
  });
  it("con errores parciales devuelve 500 y ok false", async () => {
    runPromotionGrants.mockResolvedValueOnce({
      processed: 3,
      rpcSucceeded: 2,
      errors: [
        {
          userId: "user-3",
          workspaceId: "workspace-3",
          error: "promotion failed",
        },
      ],
    });
    const response = await POST(
      makeRequest("Bearer test-cron-secret")
    );
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body).toEqual({
      ok: false,
      promotionProcessed: 3,
      promotionRpcSucceeded: 2,
      promotionErrors: [
        {
          userId: "user-3",
          workspaceId: "workspace-3",
          error: "promotion failed",
        },
      ],
    });
  });
  it("si falla el scheduler devuelve 500", async () => {
    runPromotionGrants.mockRejectedValueOnce(
      new Error("scheduler test failure")
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(
      makeRequest("Bearer test-cron-secret")
    );
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body).toEqual({
      ok: false,
      error: "scheduler test failure",
    });
  });
});
