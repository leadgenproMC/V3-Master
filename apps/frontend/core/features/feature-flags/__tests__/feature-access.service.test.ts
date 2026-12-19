import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../feature-flags.service", () => ({
  getWorkspaceFeatureFlags: vi.fn(),
}));

vi.mock("@/core/rbac/services/rbac-billing.service", () => ({
  resolveWorkspacePermissions: vi.fn(),
}));

import { getWorkspaceFeatureFlags } from "../feature-flags.service";
import { resolveWorkspacePermissions } from "@/core/rbac/services/rbac-billing.service";
import { canAccessFeature } from "../feature-access.service";

const mockedGetWorkspaceFeatureFlags = vi.mocked(getWorkspaceFeatureFlags);
const mockedResolveWorkspacePermissions = vi.mocked(resolveWorkspacePermissions);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("canAccessFeature", () => {
  it("devuelve true cuando el usuario tiene el permiso y el flag está habilitado", async () => {
    mockedResolveWorkspacePermissions.mockResolvedValue({
      workspaceId: "ws-1",
      plan: "free",
      features: ["dashboard.read"],
    });
    mockedGetWorkspaceFeatureFlags.mockResolvedValue([
      { feature_key: "dashboard.read", enabled: true },
    ]);

    const result = await canAccessFeature("dashboard.read", { workspaceId: "ws-1" });

    expect(result).toBe(true);
  });

  it("devuelve false cuando el flag está deshabilitado", async () => {
    mockedResolveWorkspacePermissions.mockResolvedValue({
      workspaceId: "ws-1",
      plan: "free",
      features: ["dashboard.read"],
    });
    mockedGetWorkspaceFeatureFlags.mockResolvedValue([
      { feature_key: "dashboard.read", enabled: false },
    ]);

    const result = await canAccessFeature("dashboard.read", { workspaceId: "ws-1" });

    expect(result).toBe(false);
  });

  it("devuelve false cuando el usuario no tiene el permiso en su plan", async () => {
    mockedResolveWorkspacePermissions.mockResolvedValue({
      workspaceId: "ws-1",
      plan: "free",
      features: ["dashboard.read"],
    });
    mockedGetWorkspaceFeatureFlags.mockResolvedValue([
      { feature_key: "leads.read", enabled: true },
    ]);

    const result = await canAccessFeature("leads.read", { workspaceId: "ws-1" });

    expect(result).toBe(false);
  });

  it("propaga errores de autenticación desde resolveWorkspacePermissions", async () => {
    mockedResolveWorkspacePermissions.mockRejectedValue(new Error("UNAUTHENTICATED"));

    await expect(
      canAccessFeature("dashboard.read", { workspaceId: "ws-1" })
    ).rejects.toThrow("UNAUTHENTICATED");
  });
});