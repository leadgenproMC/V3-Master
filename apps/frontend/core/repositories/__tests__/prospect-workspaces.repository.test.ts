import { describe, it, expect, vi, beforeEach } from "vitest";

import { createProspectWorkspace } from "../prospect-workspaces.repository";

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

import { createSupabaseServerClient } from "@/lib/supabase/server";

const mockWorkspaceId = "11111111-1111-1111-1111-111111111111";
const mockMemberUserId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const mockLeadId = "33333333-3333-3333-3333-333333333333";

const mockSupabase = {
  from: vi.fn(),
};

beforeEach(() => {
  vi.resetAllMocks();
  (createSupabaseServerClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockSupabase);
});

type DbResult = { data: unknown; error: unknown };

function setupMocks({
  membershipResult,
  prospectLeadsResult,
  existingResult,
  insertResult,
}: {
  membershipResult: DbResult;
  prospectLeadsResult: DbResult;
  existingResult: DbResult;
  insertResult: DbResult;
}) {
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
  const leadWorkspacesChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(existingResult),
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
}

describe("createProspectWorkspace", () => {
  describe("cuando el lead pertenece al workspace", () => {
    it("permite la creación de la asociación", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
        existingResult: { data: null, error: null },
        insertResult: { data: { workspace_id: mockWorkspaceId, lead_id: mockLeadId, status: "active", created_at: "2026-01-01T00:00:00Z" }, error: null },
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
      });

      await expect(createProspectWorkspace(mockWorkspaceId, mockLeadId, mockMemberUserId)).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
    });
  });

  describe("cuando la asociación ya existe", () => {
    it("retorna la asociación existente sin insertar", async () => {
      setupMocks({
        membershipResult: { data: { workspace_id: mockWorkspaceId }, error: null },
        prospectLeadsResult: { data: { id: mockLeadId, workspace_id: mockWorkspaceId }, error: null },
        existingResult: { data: { workspace_id: mockWorkspaceId, lead_id: mockLeadId, status: "active", created_at: "2026-01-01T00:00:00Z" }, error: null },
        insertResult: { data: null, error: null },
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
