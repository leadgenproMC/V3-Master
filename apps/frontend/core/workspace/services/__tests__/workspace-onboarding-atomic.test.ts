// ============================================================
// Pruebas unitarias — createWorkspaceForUser (onboarding atómico)
// ============================================================

import { describe, it, expect, vi, beforeEach } from "vitest";

var mockRpcVar: ReturnType<typeof vi.fn>;
var mockAdminRpcVar: ReturnType<typeof vi.fn>;
var mockAuthGetUserVar: ReturnType<typeof vi.fn>;

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      getUser: () => mockAuthGetUserVar(),
    },
    rpc: (...args: Parameters<typeof mockRpcVar>) => mockRpcVar(...args),
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: vi.fn(() => ({
    rpc: (...args: Parameters<typeof mockAdminRpcVar>) => mockAdminRpcVar(...args),
  })),
}));

vi.mock("@/core/credits/services/credit.service", () => ({
  CreditService: {
    grantDailyCredits: vi.fn(),
  },
}));

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { CreditService } from "@/core/credits/services/credit.service";
import { createWorkspaceForUser } from "../workspace-onboarding.service";

const mockServerClient = vi.mocked(createSupabaseServerClient);
const mockAdminClient = vi.mocked(createSupabaseAdmin);
const mockCreditService = vi.mocked(CreditService);

describe("createWorkspaceForUser", () => {
  beforeEach(() => {
    mockRpcVar = vi.fn();
    mockAdminRpcVar = vi.fn();
    mockAuthGetUserVar = vi.fn();

    mockAuthGetUserVar.mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });
    mockCreditService.grantDailyCredits.mockResolvedValue(0);
  });

  it("crea workspace mediante RPC atómica y retorna created=true", async () => {
    mockRpcVar.mockResolvedValue({
      data: { workspace_id: "ws-new", created: true },
      error: null,
    });

    const result = await createWorkspaceForUser({
      userId: "user-1",
      email: "test@example.com",
    });

    expect(mockRpcVar).toHaveBeenCalledWith("create_workspace_onboarding_atomic", {
      p_user_id: "user-1",
      p_email: "test@example.com",
      p_organization_name: null,
      p_organization_id: null,
    });
    expect(result.created).toBe(true);
    expect(result.workspaceId).toBe("ws-new");
    // Créditos iniciales, workspace_credits, onboarding y daily credits
    // están dentro de la RPC atómica; no se llaman por separado desde TS.
    expect(mockCreditService.grantDailyCredits).not.toHaveBeenCalled();
  });

  it("retorna workspace existente y concede créditos diarios (created=false)", async () => {
    mockRpcVar.mockResolvedValue({
      data: { workspace_id: "ws-existing", created: false },
      error: null,
    });

    const result = await createWorkspaceForUser({
      userId: "user-1",
      email: "test@example.com",
    });

    expect(result.created).toBe(false);
    expect(result.workspaceId).toBe("ws-existing");
    expect(mockRpcVar).toHaveBeenCalled();
    expect(mockAdminRpcVar).not.toHaveBeenCalled();
  });

  it("rechaza cuando el email no se proporciona", async () => {
    mockRpcVar.mockResolvedValue({
      data: null,
      error: { message: "INVALID_EMAIL", code: "42501" },
    });

    await expect(
      createWorkspaceForUser({
        userId: "user-1",
        email: "",
      }),
    ).rejects.toThrow("INVALID_EMAIL");
  });

  it("propaga errores de la RPC atómica sin crear recursos parciales", async () => {
    mockRpcVar.mockResolvedValue({
      data: null,
      error: { message: "WORKSPACE_INSERT_ERROR", code: "42501" },
    });

    await expect(
      createWorkspaceForUser({
        userId: "user-1",
        email: "test@example.com",
      }),
    ).rejects.toThrow("WORKSPACE_INSERT_ERROR");
  });
});
