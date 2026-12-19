import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockAuthGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRpc = vi.fn();

// Estado por tabla: cola de respuestas e índice de consumo compartido
// entre todas las llamadas a `from(tabla)`.
const tableState = new Map<
  string,
  { queue: { data: unknown; error: unknown }[]; index: number }
>();

function getTableState(
  table: string,
): { queue: { data: unknown; error: unknown }[]; index: number } {
  let state = tableState.get(table);
  if (!state) {
    state = { queue: [{ data: null, error: null }], index: 0 };
    tableState.set(table, state);
  }
  return state;
}

function buildTableChain(table: string) {
  const state = getTableState(table);
  const next = (): { data: unknown; error: unknown } => {
    const response =
      state.queue[state.index] ?? { data: null, error: null };
    state.index += 1;
    return response;
  };

  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockImplementation(() => Promise.resolve(next())),
    single: vi.fn().mockImplementation(() => Promise.resolve(next())),
    // Permite `await supabase.from(tabla).select(...).eq(...)` sin método terminal.
    then: vi.fn().mockImplementation((resolve) => resolve(next())),
  };

  return chain;
}

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    from: mockFrom,
    rpc: mockRpc,
    auth: {
      getUser: mockAuthGetUser,
    },
  })),
}));

function setTableResponses(
  responses: Record<string, { data: unknown; error: unknown }[]>,
) {
  tableState.clear();
  for (const [table, queue] of Object.entries(responses)) {
    tableState.set(table, { queue, index: 0 });
  }
  mockFrom.mockImplementation((table: string) => buildTableChain(table));
}

describe("core/tenant/services/tenant.service.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tableState.clear();
    mockRpc.mockReturnValue({ data: null, error: null });
    mockFrom.mockImplementation((table: string) => buildTableChain(table));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("createWorkspace", () => {
    it("crea workspace B2B sin columna personal_account_id (inexistente)", async () => {
      mockRpc.mockResolvedValueOnce({
        data: "ws-b2b-1",
        error: null,
      });
      setTableResponses({
        workspaces: [
          {
            data: { id: "ws-b2b-1", name: "Org Workspace", tenant_type: "b2b" },
            error: null,
          },
        ],
      });

      const { createWorkspace } = await import("./tenant.service");

      const result = await createWorkspace({
        name: "Org Workspace",
        slug: "org-workspace",
        tenantType: "b2b",
        organizationId: "org-1",
        ownerUserId: "user-1",
      });

      expect(result.id).toBe("ws-b2b-1");

      const rpcCall = mockRpc.mock.calls[0];
      expect(rpcCall[0]).toBe("create_workspace_atomic");
      expect(rpcCall[1].p_owner_user_id).toBe("user-1");
      expect(rpcCall[1].p_tenant_type).toBe("b2b");
      expect(rpcCall[1].p_organization_id).toBe("org-1");
    });

    it("crea workspace B2C sin columna personal_account_id", async () => {
      mockRpc.mockResolvedValueOnce({
        data: "ws-b2c-1",
        error: null,
      });
      setTableResponses({
        workspaces: [
          {
            data: { id: "ws-b2c-1", name: "Espacio Personal", tenant_type: "b2c" },
            error: null,
          },
        ],
      });

      const { createWorkspace } = await import("./tenant.service");

      const result = await createWorkspace({
        name: "Espacio Personal",
        slug: "personal-1",
        tenantType: "b2c",
        ownerUserId: "user-2",
      });

      expect(result.id).toBe("ws-b2c-1");

      const rpcCall = mockRpc.mock.calls[0];
      expect(rpcCall[1].p_owner_user_id).toBe("user-2");
      expect(rpcCall[1].p_tenant_type).toBe("b2c");
    });

    it("lanza error si la base de datos falla", async () => {
      mockRpc.mockResolvedValueOnce({
        data: null,
        error: new Error("DB error"),
      });

      const { createWorkspace } = await import("./tenant.service");

      await expect(
        createWorkspace({
          name: "Test",
          tenantType: "b2b",
          ownerUserId: "user-3",
        })
      ).rejects.toThrow("DB error");
    });
  });

  describe("getWorkspaceTenantInfo", () => {
    it("devuelve info de workspace B2B con organización", async () => {
      setTableResponses({
        workspaces: [
          {
            data: {
              id: "ws-b2b-1",
              tenant_type: "b2b",
              organization_id: "org-1",
              owner_id: "user-1",
              organizations: [{ name: "Mi Organización" }],
            },
            error: null,
          },
        ],
      });

      const { getWorkspaceTenantInfo } = await import("./tenant.service");

      const result = await getWorkspaceTenantInfo("ws-b2b-1");

      expect(result.tenantType).toBe("b2b");
      expect(result.ownerType).toBe("organization");
      expect(result.ownerId).toBe("org-1");
      expect(result.ownerName).toBe("Mi Organización");
      expect(result.creditPoolType).toBe("organization");
    });

    it("devuelve info de workspace B2C consultando personal_accounts por owner_id", async () => {
      setTableResponses({
        workspaces: [
          {
            data: {
              id: "ws-b2c-1",
              tenant_type: "b2c",
              organization_id: null,
              owner_id: "user-2",
            },
            error: null,
          },
        ],
        personal_accounts: [
          { data: { id: "pa-1", display_name: "Usuario Personal" }, error: null },
        ],
      });

      const { getWorkspaceTenantInfo } = await import("./tenant.service");

      const result = await getWorkspaceTenantInfo("ws-b2c-1");

      expect(result.tenantType).toBe("b2c");
      expect(result.ownerType).toBe("personal");
      expect(result.ownerId).toBe("user-2");
      expect(result.ownerName).toBe("Usuario Personal");
      expect(result.creditPoolType).toBe("personal");
    });

    it("workspace B2C sin personal_account: ownerName vacío", async () => {
      setTableResponses({
        workspaces: [
          {
            data: {
              id: "ws-b2c-2",
              tenant_type: "b2c",
              organization_id: null,
              owner_id: "user-3",
            },
            error: null,
          },
        ],
        personal_accounts: [
          { data: null, error: null },
        ],
      });

      const { getWorkspaceTenantInfo } = await import("./tenant.service");

      const result = await getWorkspaceTenantInfo("ws-b2c-2");

      expect(result.tenantType).toBe("b2c");
      expect(result.ownerName).toBe("");
      expect(result.ownerId).toBe("user-3");
    });

    it("lanza error si workspace no existe", async () => {
      setTableResponses({
        workspaces: [
          { data: null, error: new Error("Workspace not found") },
        ],
      });

      const { getWorkspaceTenantInfo } = await import("./tenant.service");

      await expect(
        getWorkspaceTenantInfo("ws-inexistente")
      ).rejects.toThrow("Workspace not found");
    });
  });

  describe("getUserWorkspaces", () => {
    const memberUserId = "user-1";
    const b2bWorkspaceId = "ws-b2b-1";
    const b2cWorkspaceId = "ws-b2c-1";
    const orgId = "org-1";

    function authAs(userId: string) {
      mockAuthGetUser.mockResolvedValue({
        data: { user: { id: userId } },
        error: null,
      });
    }

    it("usuario con varios workspaces: B2B con organización y B2C con cuenta personal", async () => {
      authAs(memberUserId);

      setTableResponses({
        workspace_members: [
          {
            data: [
              { workspace_id: b2bWorkspaceId, role: "owner" },
              { workspace_id: b2cWorkspaceId, role: "member" },
            ],
            error: null,
          },
        ],
        workspaces: [
          {
            data: [
              {
                id: b2bWorkspaceId,
                name: "Workspace Organización",
                slug: "ws-org",
                tenant_type: "b2b",
                organization_id: orgId,
                owner_id: "user-1",
                plan: "free",
                organizations: { name: "Mi Organización" },
              },
              {
                id: b2cWorkspaceId,
                name: "Espacio Personal",
                slug: "ws-p",
                tenant_type: "b2c",
                organization_id: null,
                owner_id: memberUserId,
                plan: "free",
                organizations: null,
              },
            ],
            error: null,
          },
        ],
        // personal_accounts se consulta dos veces:
        // 1) dueños de workspaces B2C (.in -> arreglo)
        // 2) cuenta personal del usuario (.maybeSingle -> objeto)
        personal_accounts: [
          {
            data: [
              {
                id: "pa-1",
                user_id: memberUserId,
                display_name: "Usuario Personal",
              },
            ],
            error: null,
          },
          {
            data: {
              id: "pa-1",
              user_id: memberUserId,
              display_name: "Usuario Personal",
              timezone: "UTC",
              plan: "free",
              subscription_status: "active",
              created_at: "2026-01-01T00:00:00Z",
              updated_at: "2026-01-01T00:00:00Z",
            },
            error: null,
          },
        ],
        organization_members: [
          {
            data: [{ organization_id: orgId, role: "organization-owner" }],
            error: null,
          },
        ],
        organizations: [
          {
            data: [
              {
                id: orgId,
                name: "Mi Organización",
                slug: "mi-organizacion",
                plan: "free",
              },
            ],
            error: null,
          },
        ],
      });

      const { getUserWorkspaces } = await import("./tenant.service");

      const result = await getUserWorkspaces(memberUserId);

      expect(result.workspaces).toHaveLength(2);

      const b2b = result.workspaces.find((w) => w.id === b2bWorkspaceId);
      expect(b2b).toBeDefined();
      expect(b2b!.tenantType).toBe("b2b");
      expect(b2b!.ownerType).toBe("organization");
      expect(b2b!.ownerId).toBe(orgId);
      expect(b2b!.ownerName).toBe("Mi Organización");
      expect(b2b!.organizationId).toBe(orgId);
      expect(b2b!.personalAccountId).toBeNull();

      const b2c = result.workspaces.find((w) => w.id === b2cWorkspaceId);
      expect(b2c).toBeDefined();
      expect(b2c!.tenantType).toBe("b2c");
      expect(b2c!.ownerType).toBe("personal");
      expect(b2c!.ownerId).toBe(memberUserId);
      expect(b2c!.ownerName).toBe("Usuario Personal");
      expect(b2c!.organizationId).toBeNull();
      expect(b2c!.personalAccountId).toBe("pa-1");

      expect(result.organizations).toHaveLength(1);
      expect(result.organizations[0].id).toBe(orgId);
      expect(result.organizations[0].role).toBe("organization-owner");

      expect(result.personalAccount).not.toBeNull();
      expect(result.personalAccount!.id).toBe("pa-1");
      expect(result.personalAccount!.userId).toBe(memberUserId);
      expect(result.personalAccount!.stripeCustomerId).toBeNull();
      expect(result.personalAccount!.stripeSubscriptionId).toBeNull();
      expect(result.personalAccount!.metadata).toEqual({});
    });

    it("cuenta personal inexistente: personalAccount es null", async () => {
      authAs(memberUserId);

      setTableResponses({
        workspace_members: [{ data: [], error: null }],
        personal_accounts: [{ data: null, error: null }],
      });

      const { getUserWorkspaces } = await import("./tenant.service");

      const result = await getUserWorkspaces(memberUserId);

      expect(result.workspaces).toEqual([]);
      expect(result.organizations).toEqual([]);
      expect(result.personalAccount).toBeNull();
    });

    it("resultados vacíos sin membresías ni organizaciones", async () => {
      authAs(memberUserId);

      setTableResponses({
        workspace_members: [{ data: [], error: null }],
        organization_members: [{ data: [], error: null }],
        personal_accounts: [{ data: null, error: null }],
      });

      const { getUserWorkspaces } = await import("./tenant.service");

      const result = await getUserWorkspaces(memberUserId);

      expect(result.workspaces).toEqual([]);
      expect(result.organizations).toEqual([]);
      expect(result.personalAccount).toBeNull();
    });

    it("error de consulta en workspace_members se propaga", async () => {
      authAs(memberUserId);

      setTableResponses({
        workspace_members: [{ data: null, error: new Error("DB error") }],
      });

      const { getUserWorkspaces } = await import("./tenant.service");

      await expect(getUserWorkspaces(memberUserId)).rejects.toThrow("DB error");
    });

    it("sin sesión de autenticación lanza AUTHENTICATION_REQUIRED", async () => {
      mockAuthGetUser.mockResolvedValue({ data: { user: null }, error: null });

      const { getUserWorkspaces } = await import("./tenant.service");

      await expect(getUserWorkspaces(memberUserId)).rejects.toThrow(
        "AUTHENTICATION_REQUIRED",
      );
    });

    it("userId distinto al de sesión lanza USER_IDENTITY_MISMATCH", async () => {
      authAs("usuario-sesion");

      const { getUserWorkspaces } = await import("./tenant.service");

      await expect(getUserWorkspaces("usuario-distinto")).rejects.toThrow(
        "USER_IDENTITY_MISMATCH",
      );
    });
  });
});
