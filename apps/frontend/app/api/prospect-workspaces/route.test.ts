import { describe, it, expect, vi, beforeEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockCreateProspectWorkspaceApplication = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock(
  "@/features/prospect-workspace/application/create-prospect-workspace.application",
  () => ({
    createProspectWorkspaceApplication: mockCreateProspectWorkspaceApplication,
  })
);

const mockWorkspaceId = "11111111-1111-1111-8111-111111111111";
const mockUserId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const mockLeadId = "33333333-3333-4333-b333-333333333333";

const successResult = {
  id: mockLeadId,
  workspaceId: mockWorkspaceId,
  prospectId: mockLeadId,
  status: "active",
  createdAt: "2026-01-01T00:00:00Z",
};

describe("app/api/prospect-workspaces/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creación nueva: devuelve 200 con prospectWorkspace.id y workspaceId", async () => {
    mockGetServerContext.mockResolvedValue({
      workspaceId: mockWorkspaceId,
      userId: mockUserId,
    });
    mockCreateProspectWorkspaceApplication.mockResolvedValue(successResult);

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost/api/prospect-workspaces", {
      method: "POST",
      body: JSON.stringify({ leadId: mockLeadId }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.prospectWorkspace).toEqual(successResult);
    expect(body.prospectWorkspace.id).toBe(mockLeadId);
    expect(body.prospectWorkspace.workspaceId).toBe(mockWorkspaceId);
    expect(mockCreateProspectWorkspaceApplication).toHaveBeenCalledWith({
      workspaceId: mockWorkspaceId,
      leadId: mockLeadId,
      userId: mockUserId,
    });
  });

  it("relación ya existente: devuelve el mismo identificador", async () => {
    mockGetServerContext.mockResolvedValue({
      workspaceId: mockWorkspaceId,
      userId: mockUserId,
    });
    mockCreateProspectWorkspaceApplication.mockResolvedValue(successResult);

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost/api/prospect-workspaces", {
      method: "POST",
      body: JSON.stringify({ leadId: mockLeadId }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.prospectWorkspace.id).toBe(mockLeadId);
    expect(body.prospectWorkspace.workspaceId).toBe(mockWorkspaceId);
  });

  it("lead no encontrado: 404 sin prospectWorkspace", async () => {
    mockGetServerContext.mockResolvedValue({
      workspaceId: mockWorkspaceId,
      userId: mockUserId,
    });
    mockCreateProspectWorkspaceApplication.mockRejectedValue(
      new Error("LEAD_NOT_FOUND")
    );

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost/api/prospect-workspaces", {
      method: "POST",
      body: JSON.stringify({ leadId: mockLeadId }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.ok).toBe(false);
    expect(body.error).toBe("LEAD_NOT_FOUND");
    expect(body.prospectWorkspace).toBeUndefined();
  });

  it("leadId inválido: 400", async () => {
    mockGetServerContext.mockResolvedValue({
      workspaceId: mockWorkspaceId,
      userId: mockUserId,
    });

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost/api/prospect-workspaces", {
      method: "POST",
      body: JSON.stringify({ leadId: "no-es-un-uuid" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.ok).toBe(false);
  });

  it("error inesperado: 500 sin presentar éxito", async () => {
    mockGetServerContext.mockResolvedValue({
      workspaceId: mockWorkspaceId,
      userId: mockUserId,
    });
    mockCreateProspectWorkspaceApplication.mockRejectedValue(
      new Error("ERROR_INESPERADO")
    );

    const { POST } = await import("./route.ts");

    const request = new Request("http://localhost/api/prospect-workspaces", {
      method: "POST",
      body: JSON.stringify({ leadId: mockLeadId }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.ok).toBe(false);
    expect(body.error).toBe("ERROR_CREATING_WORKSPACE");
    expect(body.prospectWorkspace).toBeUndefined();
  });
});
