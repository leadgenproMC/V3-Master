import { describe, it, expect, vi, beforeEach } from "vitest";

import {
  createProspectWorkspaceApplication,
} from "./create-prospect-workspace.application";

vi.mock(
  "@/features/lead-finder/application/get-lead.application",
  () => ({
    getLeadApplication: vi.fn(),
  }),
);

vi.mock(
  "@/core/repositories/prospect-workspaces.repository",
  () => ({
    createProspectWorkspace: vi.fn(),
  }),
);

import {
  getLeadApplication,
} from "@/features/lead-finder/application/get-lead.application";

import {
  createProspectWorkspace,
} from "@/core/repositories/prospect-workspaces.repository";

const mockWorkspaceId = "11111111-1111-1111-1111-111111111111";
const mockLeadId = "33333333-3333-3333-3333-333333333333";
const mockUserId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("createProspectWorkspaceApplication", () => {
  it("delegates to getLeadApplication then createProspectWorkspace", async () => {
    vi.mocked(getLeadApplication).mockResolvedValue({
      id: mockLeadId,
      workspace_id: mockWorkspaceId,
    });

    vi.mocked(createProspectWorkspace).mockResolvedValue({
      id: mockLeadId,
      workspaceId: mockWorkspaceId,
      prospectId: mockLeadId,
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
    });

    const result = await createProspectWorkspaceApplication({
      workspaceId: mockWorkspaceId,
      leadId: mockLeadId,
      userId: mockUserId,
    });

    expect(getLeadApplication).toHaveBeenCalledWith({
      workspaceId: mockWorkspaceId,
      leadId: mockLeadId,
      userId: mockUserId,
    });

    expect(createProspectWorkspace).toHaveBeenCalledWith(
      mockWorkspaceId,
      mockLeadId,
      mockUserId,
    );

    expect(result).toEqual({
      id: mockLeadId,
      workspaceId: mockWorkspaceId,
      prospectId: mockLeadId,
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
    });
  });

  it("throws LEAD_NOT_FOUND when getLeadApplication returns null", async () => {
    vi.mocked(getLeadApplication).mockResolvedValue(null);

    vi.mocked(createProspectWorkspace).mockResolvedValue({
      id: mockLeadId,
      workspaceId: mockWorkspaceId,
      prospectId: mockLeadId,
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
    });

    await expect(
      createProspectWorkspaceApplication({
        workspaceId: mockWorkspaceId,
        leadId: mockLeadId,
        userId: mockUserId,
      }),
    ).rejects.toThrow("LEAD_NOT_FOUND");

    expect(createProspectWorkspace).not.toHaveBeenCalled();
  });

  it("propagates repository errors", async () => {
    vi.mocked(getLeadApplication).mockResolvedValue({
      id: mockLeadId,
      workspace_id: mockWorkspaceId,
    });

    vi.mocked(createProspectWorkspace).mockRejectedValue(
      new Error("WORKSPACE_ACCESS_DENIED"),
    );

    await expect(
      createProspectWorkspaceApplication({
        workspaceId: mockWorkspaceId,
        leadId: mockLeadId,
        userId: mockUserId,
      }),
    ).rejects.toThrow("WORKSPACE_ACCESS_DENIED");
  });

  it("returns existing workspace without inserting when repository returns existing", async () => {
    vi.mocked(getLeadApplication).mockResolvedValue({
      id: mockLeadId,
      workspace_id: mockWorkspaceId,
    });

    vi.mocked(createProspectWorkspace).mockResolvedValue({
      id: mockLeadId,
      workspaceId: mockWorkspaceId,
      prospectId: mockLeadId,
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
    });

    const result = await createProspectWorkspaceApplication({
      workspaceId: mockWorkspaceId,
      leadId: mockLeadId,
      userId: mockUserId,
    });

    expect(result.id).toBe(mockLeadId);
    expect(result.workspaceId).toBe(mockWorkspaceId);
    expect(result.prospectId).toBe(mockLeadId);
  });
});
