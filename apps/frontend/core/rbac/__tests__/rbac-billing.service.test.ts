import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/core/auth/server/get-user", () => ({
  getUser: vi.fn(),
}));

vi.mock("@/core/billing/services/billing-entitlements.service", () => ({
  getWorkspacePlanAndFeatures: vi.fn(),
}));

import { getUser } from "@/core/auth/server/get-user";
import { getWorkspacePlanAndFeatures } from "@/core/billing/services/billing-entitlements.service";
import type { AuthUser } from "@supabase/supabase-js";
import { resolveWorkspacePermissions } from "../services/rbac-billing.service";

const mockedGetUser = vi.mocked(getUser);
const mockedGetWorkspacePlanAndFeatures = vi.mocked(getWorkspacePlanAndFeatures);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("resolveWorkspacePermissions", () => {
  it("devuelve permisos cuando el usuario está autenticado y tiene membresía", async () => {
    mockedGetUser.mockResolvedValue({ id: "user-1", email: "user@example.com" } as unknown as AuthUser);
    mockedGetWorkspacePlanAndFeatures.mockResolvedValue({
      plan: "free",
      features: ["dashboard.read", "leads.read"],
    });

    const result = await resolveWorkspacePermissions("ws-1");

    expect(mockedGetUser).toHaveBeenCalledTimes(1);
    expect(mockedGetWorkspacePlanAndFeatures).toHaveBeenCalledWith("user-1", "ws-1");
    expect(result).toEqual({
      workspaceId: "ws-1",
      plan: "free",
      features: ["dashboard.read", "leads.read"],
    });
  });

  it("lanza UNAUTHENTICATED cuando no hay sesión de usuario", async () => {
    mockedGetUser.mockResolvedValue(null);

    await expect(resolveWorkspacePermissions("ws-1")).rejects.toThrow("UNAUTHENTICATED");
    expect(mockedGetWorkspacePlanAndFeatures).not.toHaveBeenCalled();
  });

  it("propaga errores de membresía desde getWorkspacePlanAndFeatures", async () => {
    mockedGetUser.mockResolvedValue({ id: "user-1", email: "user@example.com" } as unknown as AuthUser);
    mockedGetWorkspacePlanAndFeatures.mockRejectedValue(new Error("WORKSPACE_NOT_FOUND"));

    await expect(resolveWorkspacePermissions("ws-foreign")).rejects.toThrow("WORKSPACE_NOT_FOUND");
  });
});