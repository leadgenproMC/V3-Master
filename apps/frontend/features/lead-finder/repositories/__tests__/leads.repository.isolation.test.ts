import { describe, it, expect, vi, beforeEach } from "vitest";

import {
  getWorkspaceLeads,
  getLeadById,
  getWorkspaceLeadMetrics,
} from "../leads.repository";

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: vi.fn(),
}));

import { createSupabaseAdmin } from "@/lib/supabase/admin";

const mockWorkspaceId = "11111111-1111-1111-1111-111111111111";
const mockOtherWorkspaceId = "22222222-2222-2222-2222-222222222222";
const mockMemberUserId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const mockNonMemberUserId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const mockLeadId = "33333333-3333-3333-3333-333333333333";

const mockSupabase = {
  from: vi.fn(),
  rpc: vi.fn(),
};

let currentRows: any[] = [];
let memberResponse: { data: any; error: any } = {
  data: [{ workspace_id: mockWorkspaceId }],
  error: null,
};
let lastWorkspaceIdFiltered: string | null = null;

beforeEach(() => {
  vi.resetAllMocks();
  currentRows = [];
  lastWorkspaceIdFiltered = null;
  memberResponse = {
    data: [{ workspace_id: mockWorkspaceId }],
    error: null,
  };
  (createSupabaseAdmin as any).mockReturnValue(mockSupabase);

  mockSupabase.from.mockImplementation((table: string) => {
    if (table === "workspace_members") {
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation((col: string, val: string) => {
          if (col === "user_id" && val === mockMemberUserId) {
            return {
              eq: vi.fn().mockImplementation((c2: string, v2: string) => {
                if (c2 === "workspace_id" && v2 === mockWorkspaceId) {
                  return {
                    single: vi.fn().mockResolvedValue(memberResponse),
                  };
                }
                return {
                  single: vi.fn().mockResolvedValue({
                    data: null,
                    error: { code: "PGRST116", message: "No rows found" },
                  }),
                };
              }),
            };
          }
          return {
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: "PGRST116", message: "No rows found" },
            }),
          };
        }),
      };
    }
    if (table === "prospect_leads") {
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation((col: string, val: string) => {
          if (col === "workspace_id") {
            lastWorkspaceIdFiltered = val;
          }
          return { data: currentRows, error: null };
        }),
      };
    }
    return {};
  });
});

const mockNonMemberResponse = {
  data: null,
  error: { code: "PGRST116", message: "No rows found" },
};

describe("leads.repository — aislamiento multi-tenant", () => {
  it("getWorkspaceLeads: debe permitir a un miembro consultar sus leads", async () => {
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
                      single: vi.fn().mockResolvedValue(memberResponse),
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
          order: vi.fn().mockReturnThis(),
          // Permite `await query.order(...).order(...)`.
          then: vi.fn().mockImplementation((resolve) =>
            resolve({
              data: [
                {
                  id: mockLeadId,
                  workspace_id: mockWorkspaceId,
                  niche: "tecnologia",
                  company_name: "Acme Corp",
                  location: "Madrid",
                  website: null,
                  email: null,
                  phone: null,
                  status: "new",
                  qualification: "Alta oportunidad",
                  created_at: "2026-01-01T00:00:00Z",
                },
              ],
              error: null,
            }),
          ),
        };
      }
      return {};
    });

    const result = await getWorkspaceLeads(
      { workspaceId: mockWorkspaceId, userId: mockMemberUserId },
    );

    expect(result).toHaveLength(1);
    expect(result[0].companyName).toBe("Acme Corp");
  });

  it("getWorkspaceLeads: debe rechazar a un usuario no miembro", async () => {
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
      getWorkspaceLeads(
        { workspaceId: mockWorkspaceId, userId: mockNonMemberUserId },
      )
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
  });

  it("getLeadById: debe filtrar por workspaceId solicitado", async () => {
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
                    single: vi.fn().mockResolvedValue(memberResponse),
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
              return {
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: mockLeadId,
                    workspace_id: mockWorkspaceId,
                    niche: "tecnologia",
                    company_name: "Acme Corp",
                    location: "Madrid",
                    website: null,
                    email: null,
                    phone: null,
                    status: "new",
                    qualification: "Alta oportunidad",
                    created_at: "2026-01-01T00:00:00Z",
                  },
                  error: null,
                }),
              };
            }
            // col === "id": admite el encadenado .eq("workspace_id", ...)
            return {
              eq: vi.fn().mockImplementation((c2: string, v2: string) => {
                if (c2 === "workspace_id") {
                  workspaceIdFilter(v2);
                }
                return {
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: mockLeadId,
                      workspace_id: mockWorkspaceId,
                      niche: "tecnologia",
                      company_name: "Acme Corp",
                      location: "Madrid",
                      website: null,
                      email: null,
                      phone: null,
                      status: "new",
                      qualification: "Alta oportunidad",
                      created_at: "2026-01-01T00:00:00Z",
                    },
                    error: null,
                  }),
                };
              }),
              maybeSingle: vi.fn().mockResolvedValue({
                data: null,
                error: null,
              }),
            };
          }),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: mockLeadId,
              workspace_id: mockWorkspaceId,
              niche: "tecnologia",
              company_name: "Acme Corp",
              location: "Madrid",
              website: null,
              email: null,
              phone: null,
              status: "new",
              qualification: "Alta oportunidad",
              created_at: "2026-01-01T00:00:00Z",
            },
            error: null,
          }),
        };
      }
      return {};
    });

    const result = await getLeadById(mockWorkspaceId, mockLeadId, mockMemberUserId);

    expect(result).not.toBeNull();
    expect(workspaceIdFilter).toHaveBeenCalledWith(mockWorkspaceId);
    expect(workspaceIdFilter).not.toHaveBeenCalledWith(mockOtherWorkspaceId);
  });

  it("getWorkspaceLeadMetrics: métricas con cero leads devuelve todos los contadores en cero", async () => {
    currentRows = [];

    const result = await getWorkspaceLeadMetrics(mockWorkspaceId, mockMemberUserId);

    expect(result.total).toBe(0);
    expect(result.today).toBe(0);
    expect(result.thisWeek).toBe(0);
    expect(result.thisMonth).toBe(0);
    expect(result.byStatus).toEqual({
      new: 0,
      contacted: 0,
      qualified: 0,
      won: 0,
      lost: 0,
    });
    expect(lastWorkspaceIdFiltered).toBe(mockWorkspaceId);
  });

  it("getWorkspaceLeadMetrics: métricas con distintos estados y fechas", async () => {
    const now = new Date().toISOString();
    const old = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();

    currentRows = [
      { id: "l-1", workspace_id: mockWorkspaceId, status: "new", created_at: now },
      { id: "l-2", workspace_id: mockWorkspaceId, status: "contacted", created_at: now },
      { id: "l-3", workspace_id: mockWorkspaceId, status: "qualified", created_at: old },
      { id: "l-4", workspace_id: mockWorkspaceId, status: "won", created_at: old },
      { id: "l-5", workspace_id: mockWorkspaceId, status: "lost", created_at: now },
    ];

    const result = await getWorkspaceLeadMetrics(mockWorkspaceId, mockMemberUserId);

    expect(result.total).toBe(5);
    expect(result.today).toBe(3);
    expect(result.thisWeek).toBe(3);
    expect(result.thisMonth).toBe(3);
    expect(result.byStatus).toEqual({
      new: 1,
      contacted: 1,
      qualified: 1,
      won: 1,
      lost: 1,
    });
    expect(lastWorkspaceIdFiltered).toBe(mockWorkspaceId);
  });

  it("getWorkspaceLeadMetrics: usuario miembro autorizado puede consultar métricas", async () => {
    currentRows = [
      { id: "l-1", workspace_id: mockWorkspaceId, status: "new", created_at: new Date().toISOString() },
    ];

    const result = await getWorkspaceLeadMetrics(mockWorkspaceId, mockMemberUserId);

    expect(result.total).toBe(1);
    expect(result.byStatus.new).toBe(1);
  });

  it("getWorkspaceLeadMetrics: usuario no miembro es rechazado con WORKSPACE_ACCESS_DENIED", async () => {
    memberResponse = mockNonMemberResponse;

    await expect(
      getWorkspaceLeadMetrics(mockWorkspaceId, mockNonMemberUserId)
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
  });

  it("getWorkspaceLeadMetrics: aislamiento, no filtra por otro workspace", async () => {
    currentRows = [];

    await getWorkspaceLeadMetrics(mockWorkspaceId, mockMemberUserId);

    expect(lastWorkspaceIdFiltered).toBe(mockWorkspaceId);
    expect(lastWorkspaceIdFiltered).not.toBe(mockOtherWorkspaceId);
  });
});
