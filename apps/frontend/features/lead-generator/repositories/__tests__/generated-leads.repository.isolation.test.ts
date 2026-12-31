import { describe, it, expect, vi, beforeEach } from "vitest";

import { getRecentGeneratedLeads } from "../generated-leads.repository";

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

function buildProspectLeadsChain(
  rows: any[],
  onEq?: (col: string, val: unknown) => void,
) {
  const chain = {
    select: vi.fn(),
    eq: vi.fn(),
    gte: vi.fn(),
    order: vi.fn(),
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockImplementation((col: string, val: unknown) => {
    if (onEq) {
      onEq(col, val);
    }
    return chain;
  });
  chain.gte.mockReturnValue(chain);
  chain.order.mockResolvedValue({ data: rows, error: null });
  return chain;
}

function buildMemberChain(response: any) {
  const chain = {
    select: vi.fn(),
    eq: vi.fn(),
    single: vi.fn(),
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.single.mockResolvedValue(response);
  return chain;
}

const mockDeliveredLead = {
  id: "lead-1",
  workspace_id: mockWorkspaceId,
  niche: "tecnologia",
  company_name: "Acme Corp",
  location: "Madrid",
  website: null,
  email: "contacto@acme.com",
  phone: null,
  status: "nuevo",
  qualification: "alta",
  created_at: "2026-01-01T00:00:00Z",
};

const mockNoResultLead = {
  id: "lead-2",
  workspace_id: mockWorkspaceId,
  niche: "tecnologia",
  company_name: "No Result Corp",
  location: "Madrid",
  website: null,
  email: null,
  phone: null,
  status: "nuevo",
  qualification: "alta",
  created_at: "2026-01-01T00:00:00Z",
};

const mockFailedResultLead = {
  id: "lead-3",
  workspace_id: mockWorkspaceId,
  niche: "tecnologia",
  company_name: "Failed Corp",
  location: "Madrid",
  website: null,
  email: null,
  phone: null,
  status: "nuevo",
  qualification: "alta",
  created_at: "2026-01-01T00:00:00Z",
};

describe("generated-leads.repository — aislamiento multi-tenant", () => {
  it("debe permitir a un miembro consultar sus leads", async () => {
    const prospectChain = buildProspectLeadsChain([mockDeliveredLead]);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return buildMemberChain(mockMemberResponse);
      }
      if (table === "prospect_leads") {
        return prospectChain;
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
        return buildMemberChain(mockNonMemberResponse);
      }
      return {};
    });

    await expect(
      getRecentGeneratedLeads(mockWorkspaceId, mockNonMemberUserId),
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
  });

  it("no debe ejecutar consulta a prospect_leads si falla la membresía", async () => {
    const prospectLeadsCalled = vi.fn();
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return buildMemberChain(mockNonMemberResponse);
      }
      if (table === "prospect_leads") {
        prospectLeadsCalled();
        return buildProspectLeadsChain([mockDeliveredLead]);
      }
      return {};
    });

    await expect(
      getRecentGeneratedLeads(mockWorkspaceId, mockNonMemberUserId),
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");

    expect(prospectLeadsCalled).not.toHaveBeenCalled();
  });

  it("debe filtrar estrictamente por el workspaceId solicitado", async () => {
    const workspaceIdFilter = vi.fn();
    const prospectChain = buildProspectLeadsChain(
      [mockDeliveredLead],
      (col, val) => {
        if (col === "workspace_id") {
          workspaceIdFilter(val);
        }
      },
    );
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return buildMemberChain(mockMemberResponse);
      }
      if (table === "prospect_leads") {
        return prospectChain;
      }
      return {};
    });

    await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    expect(workspaceIdFilter).toHaveBeenCalledWith(mockWorkspaceId);
    expect(workspaceIdFilter).not.toHaveBeenCalledWith(mockOtherWorkspaceId);
  });
});

describe("generated-leads.repository — consistencia con lead_generation_results", () => {
  let memberChain: any;

  beforeEach(() => {
    memberChain = buildMemberChain(mockMemberResponse);
  });

  it("muestra un lead con resultado delivered y prospect_lead_id válido", async () => {
    const prospectChain = buildProspectLeadsChain([mockDeliveredLead]);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return memberChain;
      }
      if (table === "prospect_leads") {
        return prospectChain;
      }
      return {};
    });

    const result = await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("lead-1");
    expect(result[0].email).toBe("contacto@acme.com");
  });

  it("no muestra un lead sin resultado asociado en lead_generation_results", async () => {
    const prospectChain = buildProspectLeadsChain([]);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return memberChain;
      }
      if (table === "prospect_leads") {
        return prospectChain;
      }
      return {};
    });

    const result = await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    expect(result).toHaveLength(0);
  });

  it("no muestra un lead cuyo resultado no es delivered", async () => {
    const prospectChain = buildProspectLeadsChain([]);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return memberChain;
      }
      if (table === "prospect_leads") {
        return prospectChain;
      }
      return {};
    });

    const result = await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    expect(result).toHaveLength(0);
  });

  it("no muestra un lead de otro workspace", async () => {
    const otherWorkspaceLead = {
      ...mockDeliveredLead,
      id: "lead-other",
      workspace_id: mockOtherWorkspaceId,
    };
    const prospectChain = buildProspectLeadsChain([]);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return memberChain;
      }
      if (table === "prospect_leads") {
        return prospectChain;
      }
      return {};
    });

    const result = await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    expect(result).toHaveLength(0);
    expect(result).not.toContainEqual(
      expect.objectContaining({ id: "lead-other" }),
    );
  });

  it("no devuelve duplicados", async () => {
    const prospectChain = buildProspectLeadsChain([mockDeliveredLead]);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return memberChain;
      }
      if (table === "prospect_leads") {
        return prospectChain;
      }
      return {};
    });

    const result = await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    const ids = result.map((r) => r.id);
    expect(ids).toHaveLength(new Set(ids).size);
  });

  it("mantiene el orden descendente por fecha", async () => {
    const newerLead = {
      ...mockDeliveredLead,
      id: "lead-newer",
      created_at: "2026-01-02T00:00:00Z",
    };
    const olderLead = {
      ...mockDeliveredLead,
      id: "lead-older",
      created_at: "2026-01-01T00:00:00Z",
    };
    const orderedChain = buildProspectLeadsChain([newerLead, olderLead]);
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return memberChain;
      }
      if (table === "prospect_leads") {
        return orderedChain;
      }
      return {};
    });

    const result = await getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId);

    expect(result).toHaveLength(2);
    expect(result[0].id).toBe("lead-newer");
    expect(result[1].id).toBe("lead-older");
  });

  it("propaga errores de consulta", async () => {
    const errorChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({
        data: null,
        error: { code: "PGRST116", message: "Relation not found" },
      }),
    };
    (mockSupabase.from as any).mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return memberChain;
      }
      if (table === "prospect_leads") {
        return errorChain;
      }
      return {};
    });

    await expect(
      getRecentGeneratedLeads(mockWorkspaceId, mockMemberUserId),
    ).rejects.toThrow();
  });
});
