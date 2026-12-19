import assert from "node:assert/strict";

import { describe, it } from "node:test";

import {
  getLeadDiscoveryProvider,
  isMockProvider,
  isGoogleProvider,
} from "../providers/lead-discovery.factory.ts";

function envSnapshot() {
  return {
    provider: process.env.LEAD_DISCOVERY_PROVIDER,
    apiKey: process.env.GOOGLE_MAPS_API_KEY,
    nodeEnv: process.env.NODE_ENV,
  };
}

function restoreEnv(snapshot: ReturnType<typeof envSnapshot>) {
  if (snapshot.provider === undefined) {
    delete process.env.LEAD_DISCOVERY_PROVIDER;
  } else {
    process.env.LEAD_DISCOVERY_PROVIDER = snapshot.provider;
  }

  if (snapshot.apiKey === undefined) {
    delete process.env.GOOGLE_MAPS_API_KEY;
  } else {
    process.env.GOOGLE_MAPS_API_KEY = snapshot.apiKey;
  }
  if (snapshot.nodeEnv === undefined) {
    Reflect.deleteProperty(process.env, "NODE_ENV");
  } else {
    Reflect.set(process.env, "NODE_ENV", snapshot.nodeEnv);
  }
}

describe("Lead Discovery Factory — selección de proveedor", () => {

  it("por defecto usa el proveedor mock (sin configuración)", () => {
    const before = envSnapshot();
    delete process.env.LEAD_DISCOVERY_PROVIDER;
    delete process.env.GOOGLE_MAPS_API_KEY;

    try {
      assert.strictEqual(isMockProvider(), true);
      assert.strictEqual(isGoogleProvider(), false);

      const provider = getLeadDiscoveryProvider();
      assert.ok(typeof provider.discover === "function");
    } finally {
      restoreEnv(before);
    }
  });

  it("usa Google solo cuando LEAD_DISCOVERY_PROVIDER=google y GOOGLE_MAPS_API_KEY está configurada", () => {
    const before = envSnapshot();
    process.env.LEAD_DISCOVERY_PROVIDER = "google";
    process.env.GOOGLE_MAPS_API_KEY = "test-api-key";

    try {
      assert.strictEqual(isMockProvider(), false);
      assert.strictEqual(isGoogleProvider(), true);

      const provider = getLeadDiscoveryProvider();
      assert.ok(typeof provider.discover === "function");
    } finally {
      restoreEnv(before);
    }
  });

  it("falla de forma controlada si se solicita Google sin API key", () => {
    const before = envSnapshot();
    process.env.LEAD_DISCOVERY_PROVIDER = "google";
    delete process.env.GOOGLE_MAPS_API_KEY;

    try {
      assert.strictEqual(isGoogleProvider(), false);

      assert.throws(
        () => getLeadDiscoveryProvider(),
        /GOOGLE_LEAD_PROVIDER_NOT_CONFIGURED/
      );
    } finally {
      restoreEnv(before);
    }
  });

  it("usa mock explícitamente cuando LEAD_DISCOVERY_PROVIDER=mock aunque exista API key de Google", () => {
    const before = envSnapshot();
    process.env.LEAD_DISCOVERY_PROVIDER = "mock";
    process.env.GOOGLE_MAPS_API_KEY = "test-api-key";

    try {
      assert.strictEqual(isMockProvider(), true);
      assert.strictEqual(isGoogleProvider(), false);

      const provider = getLeadDiscoveryProvider();
      assert.ok(typeof provider.discover === "function");
    } finally {
      restoreEnv(before);
    }
  });

  it("en producción rechaza mock por defecto (sin proveedor configurado)", () => {
    const before = envSnapshot();
    Reflect.set(process.env, "NODE_ENV", "production");
    delete process.env.LEAD_DISCOVERY_PROVIDER;
    delete process.env.GOOGLE_MAPS_API_KEY;

    try {
      assert.strictEqual(isMockProvider(), false);
      assert.strictEqual(isGoogleProvider(), false);

      assert.throws(
        () => getLeadDiscoveryProvider(),
        /NO_LEAD_DISCOVERY_PROVIDER_CONFIGURED/
      );
    } finally {
      restoreEnv(before);
    }
  });

  it("en producción rechaza LEAD_DISCOVERY_PROVIDER=mock explícito", () => {
    const before = envSnapshot();
    Reflect.set(process.env, "NODE_ENV", "production");
    process.env.LEAD_DISCOVERY_PROVIDER = "mock";
    delete process.env.GOOGLE_MAPS_API_KEY;

    try {
      assert.strictEqual(isMockProvider(), false);
      assert.strictEqual(isGoogleProvider(), false);

      assert.throws(
        () => getLeadDiscoveryProvider(),
        /MOCK_PROVIDER_NOT_ALLOWED_IN_PRODUCTION/
      );
    } finally {
      restoreEnv(before);
    }
  });

  it("en desarrollo permite mock por defecto sin configuración", () => {
    const before = envSnapshot();
    Reflect.set(process.env, "NODE_ENV", "development");
    delete process.env.LEAD_DISCOVERY_PROVIDER;
    delete process.env.GOOGLE_MAPS_API_KEY;

    try {
      assert.strictEqual(isMockProvider(), true);
      assert.strictEqual(isGoogleProvider(), false);

      const provider = getLeadDiscoveryProvider();
      assert.ok(typeof provider.discover === "function");
    } finally {
      restoreEnv(before);
    }
  });
});
