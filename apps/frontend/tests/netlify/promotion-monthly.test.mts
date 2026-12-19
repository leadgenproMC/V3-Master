import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import promotionMonthly from "../../netlify/functions/promotion-monthly.mts";
const originalBaseUrl = process.env.LEADGENPRO_APP_URL;
const originalSecret = process.env.CRON_SECRET;
const originalFetch = globalThis.fetch;
const originalLog = console.log;
let fetchCalls: Array<{ url: string; options: RequestInit }> = [];
beforeEach(() => {
  process.env.LEADGENPRO_APP_URL = "https://example.test/";
  process.env.CRON_SECRET = "test-secret";
  fetchCalls = [];
  globalThis.fetch = (async (input, init) => {
    fetchCalls.push({
      url: String(input),
      options: init ?? {},
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  console.log = () => {};
});
afterEach(() => {
  if (originalBaseUrl === undefined) {
    delete process.env.LEADGENPRO_APP_URL;
  } else {
    process.env.LEADGENPRO_APP_URL = originalBaseUrl;
  }
  if (originalSecret === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = originalSecret;
  }
  globalThis.fetch = originalFetch;
  console.log = originalLog;
});
describe("Netlify promotion-monthly", () => {
  it("rechaza variables de entorno ausentes", async () => {
    delete process.env.CRON_SECRET;
    await assert.rejects(
      promotionMonthly(),
      /Missing LEADGENPRO_APP_URL or CRON_SECRET/
    );
    assert.equal(fetchCalls.length, 0);
  });
  it("envía POST al endpoint correcto con Bearer y timeout", async () => {
    await promotionMonthly();
    assert.equal(fetchCalls.length, 1);
    assert.equal(
      fetchCalls[0].url,
      "https://example.test/api/credits/promotion-cron"
    );
    assert.equal(fetchCalls[0].options.method, "POST");
    const headers = new Headers(fetchCalls[0].options.headers);
    assert.equal(headers.get("authorization"), "Bearer test-secret");
    assert.equal(headers.get("accept"), "application/json");
    assert.ok(fetchCalls[0].options.signal instanceof AbortSignal);
  });
  it("rechaza una respuesta HTTP de error", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: false }), {
        status: 500,
      })) as typeof fetch;
    await assert.rejects(
      promotionMonthly(),
      /FIRST_99_2026 processing failed \(HTTP 500\)/
    );
  });
  it("rechaza una respuesta que no contiene JSON válido", async () => {
    globalThis.fetch = (async () =>
      new Response("respuesta inválida", {
        status: 200,
      })) as typeof fetch;
    await assert.rejects(
      promotionMonthly(),
      /returned invalid JSON/
    );
  });
  it("rechaza JSON con ok false aunque HTTP sea 200", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({
        ok: false,
        promotionErrors: [{ error: "promotion failed" }],
      }), {
        status: 200,
      })) as typeof fetch;
    await assert.rejects(
      promotionMonthly(),
      /FIRST_99_2026 processing failed \(HTTP 200\)/
    );
  });
  it("acepta una respuesta HTTP 200 con ok true", async () => {
    await assert.doesNotReject(promotionMonthly());
    assert.equal(fetchCalls.length, 1);
  });
});