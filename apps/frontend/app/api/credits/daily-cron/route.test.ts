import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { runDailyGrants } = vi.hoisted(() => ({
  runDailyGrants: vi.fn(),
}));
vi.mock("@/core/credits/services/daily-credit-scheduler.service", () => ({
  DailyCreditScheduler: {
    runDailyGrants,
  },
}));
import { GET, POST } from "./route";
const originalCronSecret = process.env.CRON_SECRET;
const schedulerResult = {
  processed: 10,
  granted: 8,
  skipped: 2,
  errors: [],
  promotionProcessed: 3,
  promotionRpcSucceeded: 3,
  promotionErrors: 0,
};
function makeRequest(method: "GET" | "POST", authorization?: string) {
  return new Request("http://localhost/api/credits/daily-cron", {
    method,
    headers: authorization ? { authorization } : {},
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRON_SECRET = "test-cron-secret";
  runDailyGrants.mockResolvedValue(schedulerResult);
});
afterEach(() => {
  if (originalCronSecret === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = originalCronSecret;
  }
  vi.restoreAllMocks();
});
describe("daily-cron route", () => {
  it("GET sin CRON_SECRET configurado devuelve 401", async () => {
    delete process.env.CRON_SECRET;
    const response = await GET(makeRequest("GET", "Bearer test-cron-secret"));
    expect(response.status).toBe(401);
    expect(runDailyGrants).not.toHaveBeenCalled();
  });
  it("GET sin Authorization devuelve 401", async () => {
    const response = await GET(makeRequest("GET"));
    expect(response.status).toBe(401);
    expect(runDailyGrants).not.toHaveBeenCalled();
  });
  it("GET con secreto incorrecto devuelve 401", async () => {
    const response = await GET(makeRequest("GET", "Bearer wrong-secret"));
    expect(response.status).toBe(401);
    expect(runDailyGrants).not.toHaveBeenCalled();
  });
  it("GET autorizado ejecuta el scheduler y devuelve sus métricas", async () => {
    const response = await GET(
      makeRequest("GET", "Bearer test-cron-secret")
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(runDailyGrants).toHaveBeenCalledTimes(1);
    expect(body).toEqual({
      ok: true,
      ...schedulerResult,
    });
  });
  it("POST autorizado conserva la compatibilidad", async () => {
    const response = await POST(
      makeRequest("POST", "Bearer test-cron-secret")
    );
    expect(response.status).toBe(200);
    expect(runDailyGrants).toHaveBeenCalledTimes(1);
  });
  it("un error del scheduler devuelve HTTP 500", async () => {
    runDailyGrants.mockRejectedValueOnce(new Error("scheduler test failure"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await GET(
      makeRequest("GET", "Bearer test-cron-secret")
    );
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body).toEqual({
      ok: false,
      error: "scheduler test failure",
    });
  });
});