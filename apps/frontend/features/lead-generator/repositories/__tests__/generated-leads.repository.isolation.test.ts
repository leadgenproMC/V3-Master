import { describe, it, expect, vi, beforeEach } from "vitest";

import { getRecentGeneratedLeads } from "../generated-leads.repository";

// Mock de createSupabaseAdmin antes de importar el repositorio
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: vi.fn(),
}));

import { createSupabaseAdmin } from "@/lib/supabase/admin";

const mockWorkspaceId = "11111111-1111-1111-1111-111111111111";
const mockOtherWorkspaceId = "22222222-2222-2222-2222-222222222222";
const mockMemberUserId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const mockNonMemberUserId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

const mockSupabase = {
  from: vi.fn(),
  rpc: vi.fn(),
};

beforeEach(() => {
  vi.resetAllMocks();
  (createSupabaseAdmin as any).mockReturnValue(mockSupabase);
});

const mockMemberResponse = {
  data: [{ workspace_id: mockWorkspaceId }],
  error: null,
};

const mockNonMemberResponse = {
  data: null,
  error: { code: "PGRST116", message: "No rows found" },
};

const mockLeadsData = {
  data: [
    {
      id: "lead-1",
      workspace_id: mockWorkspaceId,
      niche: "tecnologia",
      company_name: "Acme Corp",
      location: "Madrid",
      website: null,
      email: null,
      phone: null,
      status: "nuevo",
      qualification: "alta",
      created_at: "2026-01-01T00:00:00Z",
    },
  ],
  error: null,
};

describe("generated-leads.repository — aislamiento multi-tenant", () => {
  it("debe permitir a un miembro consultar sus leads", async () => {
    // Se valida membresía primero, luego se consulta prospect_leads
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation((col: string, val: string) => {
            if (col === "user_id" && val === mockMemberUserId) {
              return {
                eq: vi.fn().mockImplementation((c2: string, v2: string) => {
                  if (c2 === "workspace_id" && v2 === mockWorkspaceId) {
                    return {
                      single: vi.fn().mockResolvedValue(mockMemberResponse),
                    };
                  }
                  return { single: vi.fn().mockResolvedValue(mockNonMemberResponse) };
                }),
              };
            }
            return { eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue(mockNonMemberResponse) };
          }),
        };
      }
      if (table === "prospect_leads") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          gte: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue(mockLeadsData),
        };
      }
      return {};
    });

    const result = await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    expect(result).toHaveLength(1);
    expect(result[0].companyName).toBe("Acme Corp");
  });

  it("debe rechazar a un usuario no miembro de otro workspace", async () => {
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation((col: string, val: string) => {
            if (col === "user_id" && val === mockNonMemberUserId) {
              return {
                eq: vi.fn().mockImplementation((c2: string, v2: string) => {
                  if (c2 === "workspace_id" && v2 === mockWorkspaceId) {
                    return {
                      single: vi.fn().mockResolvedValue(mockNonMemberResponse),
                    };
                  }
                  return { single: vi.fn().mockResolvedValue(mockNonMemberResponse) };
                }),
              };
            }
            return { eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue(mockNonMemberResponse) };
          }),
        };
      }
      return {};
    });

    await expect(
      getRecentGeneratedLeads(mockWorkspaceId, mockNonMemberUserId)
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
  });

  it("no debe ejecutar consulta a prospect_leads si falla la membresía", async () => {
    const prospectLeadsCalled = vi.fn();
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation((col: string, val: string) => {
            if (col === "user_id" && val === mockNonMemberUserId) {
              return {
                eq: vi.fn().mockImplementation((c2: string, v2: string) => {
                  if (c2 === "workspace_id" && v2 === mockWorkspaceId) {
                    return {
                      single: vi.fn().mockResolvedValue(mockNonMemberResponse),
                    };
                  }
                  return { single: vi.fn().mockResolvedValue(mockNonMemberResponse) };
                }),
              };
            }
            return { eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue(mockNonMemberResponse) };
          }),
        };
      }
      if (table === "prospect_leads") {
        prospectLeadsCalled();
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          gte: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue(mockLeadsData),
        };
      }
      return {};
    });

    await expect(
      getRecentGeneratedLeads(mockWorkspaceId, mockNonMemberUserId)
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");

    expect(prospectLeadsCalled).not.toHaveBeenCalled();
  });

  it("debe filtrar estrictamente por el workspaceId solicitado", async () => {
    const workspaceIdFilter = vi.fn();
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation((col: string, val: string) => {
            if (col === "user_id" && val === mockMemberUserId) {
              return {
                eq: vi.fn().mockImplementation((c2: string, v2: string) => {
                  if (c2 === "workspace_id" && v2 === mockWorkspaceId) {
                    return {
                      single: vi.fn().mockResolvedValue(mockMemberResponse),
                    };
                  }
                  return { single: vi.fn().mockResolvedValue(mockNonMemberResponse) };
                }),
              };
            }
            return { eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue(mockNonMemberResponse) };
          }),
        };
      }
      if (table === "prospect_leads") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation((col: string, val: string) => {
            if (col === "workspace_id") {
              workspaceIdFilter(val);
            }
            return {
              gte: vi.fn().mockReturnThis(),
              order: vi.fn().mockResolvedValue(mockLeadsData),
            };
          }),
          gte: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue(mockLeadsData),
        };
      }
      return {};
    });

    await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    expect(workspaceIdFilter).toHaveBeenCalledWith(mockWorkspaceId);
    expect(workspaceIdFilter).not.toHaveBeenCalledWith(mockOtherWorkspaceId);
  });
});
