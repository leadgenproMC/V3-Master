import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/core/rbac/services/rbac-billing.service", () => ({
  resolveWorkspacePermissions: vi.fn(),
}));

vi.mock("@/core/billing/services/billing-status.service", () => ({
  getWorkspaceBillingStatus: vi.fn(),
}));

import { resolveWorkspacePermissions } from "@/core/rbac/services/rbac-billing.service";
import { getWorkspaceBillingStatus } from "@/core/billing/services/billing-status.service";
import { getSyncedPermissions } from "@/core/access/sync/permission-sync.engine";

const mockedResolveWorkspacePermissions = vi.mocked(resolveWorkspacePermissions);
const mockedGetWorkspaceBillingStatus = vi.mocked(getWorkspaceBillingStatus);

describe("getSyncedPermissions — no usa caché local como autoridad", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("siempre consulta la base de datos, no retorna caché", async () => {
    mockedResolveWorkspacePermissions.mockResolvedValue({
      workspaceId: "ws-1",
      plan: "pro",
      features: ["dashboard.read", "leads.read", "billing.write", "ai.generate"],
    });
    mockedGetWorkspaceBillingStatus.mockResolvedValue({
      plan: "pro",
      allowedFeatures: ["dashboard.read", "leads.read", "billing.write", "ai.generate"],
    });

    const result1 = await getSyncedPermissions("ws-1");
    const result2 = await getSyncedPermissions("ws-1");

    expect(mockedResolveWorkspacePermissions).toHaveBeenCalledTimes(2);
    expect(mockedGetWorkspaceBillingStatus).toHaveBeenCalledTimes(2);
    expect(result1).toEqual(result2);
  });

  it("interseca features de RBAC y billing", async () => {
    mockedResolveWorkspacePermissions.mockResolvedValue({
      workspaceId: "ws-1",
      plan: "pro",
      features: ["dashboard.read", "leads.read", "billing.write"],
    });
    mockedGetWorkspaceBillingStatus.mockResolvedValue({
      plan: "pro",
      allowedFeatures: ["dashboard.read", "ai.generate", "markets.research"],
    });

    const result = await getSyncedPermissions("ws-1");

    expect(result.features).toEqual(["dashboard.read"]);
  });

  it("propaga error de autenticación desde RBAC", async () => {
    mockedResolveWorkspacePermissions.mockRejectedValue(
      new Error("UNAUTHENTICATED")
    );
    mockedGetWorkspaceBillingStatus.mockResolvedValue({
      plan: "free",
      allowedFeatures: ["dashboard.read"],
    });

    await expect(getSyncedPermissions("ws-1")).rejects.toThrow(
      "UNAUTHENTICATED"
    );
  });

  it("propaga error de billing desde getWorkspaceBillingStatus", async () => {
    mockedResolveWorkspacePermissions.mockResolvedValue({
      workspaceId: "ws-1",
      plan: "pro",
      features: ["dashboard.read", "billing.write"],
    });
    mockedGetWorkspaceBillingStatus.mockRejectedValue(
      new Error("WORKSPACE_BILLING_NOT_FOUND")
    );

    await expect(getSyncedPermissions("ws-1")).rejects.toThrow(
      "WORKSPACE_BILLING_NOT_FOUND"
    );
  });
});
