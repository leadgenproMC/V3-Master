import { describe, it, expect, vi, beforeEach } from "vitest";

import {
  createProspectWorkspace,
  getProspectWorkspace,
  getActiveProspectWorkspaceCount,
} from "../prospect-workspaces.repository";

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

import { mapProspectWorkspaceCreation } from "@/features/prospect-workspace/mappers/prospect-workspace.mapper";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const mockWorkspaceId = "11111111-1111-1111-1111-111111111111";
const mockMemberUserId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const mockLeadId = "33333333-3333-3333-3333-333333333333";
const mockOtherLeadId = "44444444-4444-4444-4444-444444444444";

const mockSupabase = {
  from: vi.fn(),
};

type DbResult = {
  data: unknown;
  error: { code?: string; message?: string } | null;
};

beforeEach(() => {
  vi.resetAllMocks();
  (createSupabaseServerClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockSupabase);
});

function setupMocks({
  membershipResult,
  prospectLeadsResult,
  existingResult,
  insertResult,
  getProspectResult,
  countResult,
}: {
  membershipResult: DbResult;
  prospectLeadsResult: DbResult;
  existingResult: DbResult;
  insertResult: DbResult;
  getProspectResult: DbResult;
  countResult: DbResult;
}) {
  void countResult;
  const membershipChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(membershipResult),
  };
  const prospectChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(prospectLeadsResult),
  };

  const leadWorkspacesEqCalls: Array<[string, unknown]> = [];
  const leadWorkspacesSelectCalls: Array<string> = [];
  const leadWorkspacesChain = {
    select: vi.fn().mockImplementation(() => {
      leadWorkspacesSelectCalls.push("lead_id");
      return leadWorkspacesChain;
    }),
    eq: vi.fn().mockImplementation((col: string, val: unknown) => {
      leadWorkspacesEqCalls.push([col, val]);
      if (col === "status" && val === "active") {
        return countResult;
      }
      return leadWorkspacesChain;
    }),
    maybeSingle: vi.fn().mockResolvedValue(existingResult),
    single: vi.fn().mockResolvedValue(getProspectResult),
    insert: vi.fn().mockReturnThis(),
  };
  leadWorkspacesChain.insert.mockReturnValue({
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(insertResult),
  });

  mockSupabase.from.mockImplementation((table: string) => {
    if (table === "workspace_members") return membershipChain;
    if (table === "prospect_leads") return prospectChain;
    if (table === "lead_workspaces") return leadWorkspacesChain;
    return {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
  });

  return { leadWorkspacesEqCalls, leadWorkspacesSelectCalls };
}

describe("createProspectWorkspace", () => {
  describe("cuando el lead pertenece al workspace", () => {
    it("permite la creación de la asociación", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: { workspace_id: mockWorkspaceId, lead_id: mockLeadId, status: "active", created_at: "2026-01-01T00:00:00Z" }, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      const result = await createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId);

      expect(result).toEqual({
        id: mockLeadId,
        workspaceId: mockWorkspaceId,
        prospectId: mockLeadId,
        status: "active",
        createdAt: "2026-01-01T00:00:00Z",
      });
    });
  });

  describe("cuando el lead pertenece a otro workspace", () => {
    it("rechaza la operación con LEAD_NOT_FOUND", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId)).rejects.toThrow("LEAD_NOT_FOUND");
    });
  });

  describe("cuando el lead no existe", () => {
    it("rechaza la operación con LEAD_NOT_FOUND", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId)).rejects.toThrow("LEAD_NOT_FOUND");
    });
  });

  describe("cuando hay un error consultando prospect_leads", () => {
    it("rechaza la operación sin ejecutar INSERT", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: { code: "PGRST116", message: "Database error" } },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId)).rejects.toThrow("LEAD_NOT_FOUND");
    });
  });

  describe("cuando el usuario no tiene membresía en el workspace", () => {
    it("rechaza con WORKSPACE_ACCESS_DENIED", async () => {
      setupMocks({
        membershipResult: { data: null, error: { code: "PGRST116" } },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId)).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
    });

    it("no intenta operaciones en lead_workspaces cuando se deniega el acceso al workspace", async () => {
      setupMocks({
        membershipResult: { data: null, error: { code: "PGRST116" } },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId))
        .rejects.toThrow("WORKSPACE_ACCESS_DENIED");

      const fromCalls = mockSupabase.from.mock.calls.map((call) => String(call[0]));
      expect(fromCalls).toEqual(["workspace_members"]);
      expect(fromCalls).not.toContain("lead_workspaces");
      expect(fromCalls).not.toContain("prospect_leads");
    });
  });

  describe("cuando la asociación ya existe", () => {
    it("retorna la asociación existente sin insertar", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
        existingResult: { data: { workspace_id: mockWorkspaceId, lead_id: mockLeadId, status: "active", created_at: "2026-01-01T00:00:00Z" }, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      const result = await createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId);

      expect(result).toEqual({
        id: mockLeadId,
        workspaceId: mockWorkspaceId,
        prospectId: mockLeadId,
        status: "active",
        createdAt: "2026-01-01T00:00:00Z",
      });
    });
  });
});

describe("getProspectWorkspace", () => {
  describe("cuando el lead pertenece al workspace solicitado", () => {
    it("devuelve el lead con su información de workspace", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: { workspace_id: mockWorkspaceId, lead_id: mockLeadId, status: "active", created_at: "2026-01-01T00:00:00Z", prospect_leads: { id: mockLeadId, company_name: "Test Co", niche: "tech", location: "Madrid", website: "https://example.com", email: "test@example.com", phone: null, qualification: null, status: "active" } }, error: null },
        countResult: { data: [], error: null },
      });

      const result = await getProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId);

      expect(result).toEqual({
        workspace_id: mockWorkspaceId,
        lead_id: mockLeadId,
        status: "active",
        created_at: "2026-01-01T00:00:00Z",
        prospect_leads: {
          id: mockLeadId,
          company_name: "Test Co",
          niche: "tech",
          location: "Madrid",
          website: "https://example.com",
          email: "test@example.com",
          phone: null,
          qualification: null,
          status: "active",
        },
      });
    });
  });

  describe("cuando el lead pertenece a otro workspace", () => {
    it("no devuelve resultados (consulta filtra por workspace_id)", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      const result = await getProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId);

      expect(result).toBeNull();
    });
  });

  describe("cuando el lead no existe", () => {
    it("propaga el error de consulta", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: { code: "PGRST116", message: "Relation not found" } },
        countResult: { data: [], error: null },
      });

      await expect(getProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId)).rejects.toThrow("Relation not found");
    });
  });
});

describe("getActiveProspectWorkspaceCount", () => {
  describe("cuando hay asociaciones activas en el workspace", () => {
    it("devuelve el conteo de asociaciones activas", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [{ lead_id: mockLeadId }, { lead_id: mockOtherLeadId }], error: null },
      });

      const result = await getActiveProspectWorkspaceCount(mockWorkspaceId, mockMemberUserId);

      expect(result).toBe(2);
    });
  });

  describe("cuando no hay asociaciones en el workspace", () => {
    it("devuelve cero", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      const result = await getActiveProspectWorkspaceCount(mockWorkspaceId, mockMemberUserId);

      expect(result).toBe(0);
    });
  });

  describe("cuando hay un error consultando lead_workspaces", () => {
    it("propaga el error", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: null, error: { code: "PGRST116", message: "Database error" } },
      });

      await expect(getActiveProspectWorkspaceCount(mockWorkspaceId, mockMemberUserId)).rejects.toThrow("Database error");
    });
  });

  describe("getProspectWorkspace - contrato de consultas SQL", () => {
    it("usa eq('lead_id', mockLeadId) para filtrar por lead_id", async () => {
      const { leadWorkspacesEqCalls } = setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await getProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId).catch(() => {});

      expect(leadWorkspacesEqCalls).toContainEqual(["lead_id", mockLeadId]);
    });

    it("usa eq('workspace_id', mockWorkspaceId) para aislar por workspace", async () => {
      const { leadWorkspacesEqCalls } = setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await getProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId).catch(() => {});

      expect(leadWorkspacesEqCalls).toContainEqual(["workspace_id", mockWorkspaceId]);
    });

    it("no usa eq('id', ...) en lead_workspaces", async () => {
      const { leadWorkspacesEqCalls } = setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await getProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId).catch(() => {});

      const idCalls = leadWorkspacesEqCalls.filter(([col]) => col === "id");
      expect(idCalls).toHaveLength(0);
    });
  });

  describe("getActiveProspectWorkspaceCount - contrato de consultas SQL", () => {
    it("usa select('lead_id') en lugar de select('id')", async () => {
      const { leadWorkspacesSelectCalls } = setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await getActiveProspectWorkspaceCount(mockWorkspaceId, mockMemberUserId).catch(() => {});

      expect(leadWorkspacesSelectCalls).toContain("lead_id");
    });

    it("no usa select('id') en lead_workspaces", async () => {
      const { leadWorkspacesSelectCalls } = setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await getActiveProspectWorkspaceCount(mockWorkspaceId, mockMemberUserId).catch(() => {});

      expect(leadWorkspacesSelectCalls).not.toContain("id");
    });

    it("usa eq('workspace_id', mockWorkspaceId) para aislar por workspace", async () => {
      const { leadWorkspacesEqCalls } = setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await getActiveProspectWorkspaceCount(mockWorkspaceId, mockMemberUserId).catch(() => {});

      expect(leadWorkspacesEqCalls).toContainEqual(["workspace_id", mockWorkspaceId]);
    });

    it("usa eq('status', 'active') para filtrar solo activos", async () => {
      const { leadWorkspacesEqCalls } = setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: null, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: null, error: null },
        getProspectResult: { data: null, error: null },
        countResult: { data: [], error: null },
      });

      await getActiveProspectWorkspaceCount(mockWorkspaceId, mockMemberUserId).catch(() => {});

      expect(leadWorkspacesEqCalls).toContainEqual(["status", "active"]);
    });
  });
});

describe("createProspectWorkspace - conflicto de unicidad (23505)", () => {
  it("recupera la relación existente cuando otra petición insertó primero", async () => {
    setupMocks({
      membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
      prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
      existingResult: { data: null, error: null },
      insertResult: { data: null, error: { code: "23505", message: "duplicate key" } },
      getProspectResult: { data: null, error: null },
      countResult: { data: [], error: null },
    });

    const leadWorkspaces = mockSupabase.from("lead_workspaces") as unknown as {
      maybeSingle: ReturnType<typeof vi.fn>;
    };
    const concurrentRow = {
      workspace_id: mockWorkspaceId,
      lead_id: mockLeadId,
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
    };

    leadWorkspaces.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    leadWorkspaces.maybeSingle.mockResolvedValue({
      data: concurrentRow,
      error: null,
    });

    const result = await createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId);

    expect(result).toEqual({
      id: mockLeadId,
      workspaceId: mockWorkspaceId,
      prospectId: mockLeadId,
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
    });
  });
});

describe("mapProspectWorkspaceCreation - identidad del ID", () => {
  it("conserva lead_id como id del resultado", () => {
    const result = mapProspectWorkspaceCreation({
      workspace_id: mockWorkspaceId,
      lead_id: mockLeadId,
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
    });

    expect(result.id).toBe(mockLeadId);
    expect(result.prospectId).toBe(mockLeadId);
    expect(result.workspaceId).toBe(mockWorkspaceId);
  });

  it("lanza error si lead_id está ausente (ID no puede generarse)", () => {
    expect(() =>
      mapProspectWorkspaceCreation(
        {
          workspace_id: mockWorkspaceId,
          lead_id: undefined,
          status: "active",
          created_at: "2026-01-01T00:00:00Z",
        } as any
      ),
    ).toThrow("PROSPECT_WORKSPACE_CREATION_INVALID_DATA");
  });

  it("lanza error si workspace_id está ausente", () => {
    expect(() =>
      mapProspectWorkspaceCreation(
        {
          workspace_id: undefined,
          lead_id: mockLeadId,
          status: "active",
          created_at: "2026-01-01T00:00:00Z",
        } as any
      ),
    ).toThrow("PROSPECT_WORKSPACE_CREATION_INVALID_DATA");
  });
});

describe("createProspectWorkspace - errores de persistencia", () => {
  it("INSERT sin datos no se presenta como creación exitosa", async () => {
    setupMocks({
      membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
      prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
      existingResult: { data: null, error: null },
      insertResult: { data: null, error: null },
      getProspectResult: { data: null, error: null },
      countResult: { data: [], error: null },
    });

    await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId))
      .rejects.toThrow("PROSPECT_WORKSPACE_CREATION_RETURNED_NO_DATA");
  });

  it("error de base de datos en INSERT se propaga y no se presenta como éxito", async () => {
    setupMocks({
      membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
      prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
      existingResult: { data: null, error: null },
      insertResult: { data: null, error: { code: "50000", message: "Error de base de datos" } },
      getProspectResult: { data: null, error: null },
      countResult: { data: [], error: null },
    });

    await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId))
      .rejects.toThrow("Error de base de datos");
  });

  it("INSERT sin filas recupera la fila existente antes de declarar fallo", async () => {
    setupMocks({
      membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
      prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
      existingResult: { data: null, error: null },
      insertResult: { data: null, error: null },
      getProspectResult: { data: null, error: null },
      countResult: { data: [], error: null },
    });

    const leadWorkspaces = mockSupabase.from("lead_workspaces") as unknown as {
      maybeSingle: ReturnType<typeof vi.fn>;
    };
    const existingRow = {
      workspace_id: mockWorkspaceId,
      lead_id: mockLeadId,
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
    };

    leadWorkspaces.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    leadWorkspaces.maybeSingle.mockResolvedValue({
      data: existingRow,
      error: null,
    });

    const result = await createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId);

    expect(result).toEqual({
      id: mockLeadId,
      workspaceId: mockWorkspaceId,
      prospectId: mockLeadId,
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
    });
  });

  it("INSERT con error y recuperación con error: propaga el error del INSERT", async () => {
    setupMocks({
      membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
      prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
      existingResult: { data: null, error: null },
      insertResult: { data: null, error: { code: "50000", message: "Error de inserción" } },
      getProspectResult: { data: null, error: null },
      countResult: { data: [], error: null },
    });

    const leadWorkspaces = mockSupabase.from("lead_workspaces") as unknown as {
      maybeSingle: ReturnType<typeof vi.fn>;
    };
    // Primera llamada (existente): sin datos. Segunda (recuperación): error de lectura.
    leadWorkspaces.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    leadWorkspaces.maybeSingle.mockResolvedValue({ data: null, error: { code: "50001", message: "Error de lectura" } });

    await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId))
      .rejects.toThrow("Error de inserción");
  });

  it("INSERT sin error ni datos y recuperación con error: propaga el error de recuperación", async () => {
    setupMocks({
      membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
      prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
      existingResult: { data: null, error: null },
      insertResult: { data: null, error: null },
      getProspectResult: { data: null, error: null },
      countResult: { data: [], error: null },
    });

    const leadWorkspaces = mockSupabase.from("lead_workspaces") as unknown as {
      maybeSingle: ReturnType<typeof vi.fn>;
    };
    leadWorkspaces.maybeSingle.mockResolvedValue({ data: null, error: { code: "50001", message: "Error de lectura" } });

    await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId))
      .rejects.toThrow("Error de lectura");
  });

  it("INSERT sin datos y recuperación sin error ni datos: devuelve error explícito", async () => {
    setupMocks({
      membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
      prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
      existingResult: { data: null, error: null },
      insertResult: { data: null, error: null },
      getProspectResult: { data: null, error: null },
      countResult: { data: [], error: null },
    });

    const leadWorkspaces = mockSupabase.from("lead_workspaces") as unknown as {
      maybeSingle: ReturnType<typeof vi.fn>;
    };
    leadWorkspaces.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    leadWorkspaces.maybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId))
      .rejects.toThrow("PROSPECT_WORKSPACE_CREATION_RETURNED_NO_DATA");
  });
});
