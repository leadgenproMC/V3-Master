import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/react";

const mockWorkspaceId = "11111111-1111-1111-8111-111111111111";
const mockLeadId = "33333333-3333-4333-b333-333333333333";

const mockPush = vi.fn();
const mockRouter = { push: mockPush };
const mockUseRouter = vi.fn(() => mockRouter);
const mockUseParams = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: mockUseRouter,
  useParams: mockUseParams,
}));

const originalFetch = globalThis.fetch;

let CreateProspectWorkspaceButton: any;

beforeEach(async () => {
  mockPush.mockClear();
  mockUseRouter.mockClear();
  mockUseParams.mockClear();
  mockUseRouter.mockReturnValue(mockRouter as any);
  mockUseParams.mockReturnValue({
    locale: "es",
    workspaceId: mockWorkspaceId,
  } as any);
  globalThis.fetch = vi.fn();
  const mod = await import("./CreateProspectWorkspaceButton");
  CreateProspectWorkspaceButton = mod.default;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

const successBody = {
  ok: true,
  prospectWorkspace: {
    id: mockLeadId,
    workspaceId: mockWorkspaceId,
    prospectId: mockLeadId,
    status: "active",
    createdAt: "2026-01-01T00:00:00Z",
  },
};

function mockFetch(response: unknown) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => response,
  } as unknown as Response);
}

async function clickCreate(leadId = mockLeadId) {
  const utils = render(<CreateProspectWorkspaceButton leadId={leadId} />);
  fireEvent.click(utils.getByRole("button"));
  return utils;
}

describe("CreateProspectWorkspaceButton", () => {
  it("respuesta válida: navega a la ruta del workspace del prospecto", async () => {
    mockFetch(successBody);

    const utils = await clickCreate();

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        `/es/workspace/${mockWorkspaceId}/prospect-workspaces/${mockLeadId}`
      )
    );
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/prospect-workspaces",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ leadId: mockLeadId }),
      })
    );
  });

  it("respuesta sin ID: error explícito y sin navegación", async () => {
    mockFetch({
      ok: true,
      prospectWorkspace: { workspaceId: mockWorkspaceId },
    });

    const { getByText } = await clickCreate();

    await waitFor(() =>
      expect(getByText(/Prospect workspace identity is invalid/)).toBeInTheDocument()
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("workspaceId de otro workspace: no navega ni usa ese ID", async () => {
    mockFetch({
      ok: true,
      prospectWorkspace: {
        id: mockLeadId,
        workspaceId: "otro-workspace",
        prospectId: mockLeadId,
        status: "active",
        createdAt: "2026-01-01T00:00:00Z",
      },
    });

    const { getByText } = await clickCreate();

    await waitFor(() =>
      expect(getByText(/Prospect workspace identity is invalid/)).toBeInTheDocument()
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("respuesta no exitosa: error explícito y sin navegación", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ ok: false, error: "ERROR_CREATING_WORKSPACE" }),
    } as unknown as Response);

    const { getByText } = await clickCreate();

    await waitFor(() =>
      expect(getByText(/ERROR_CREATING_WORKSPACE/)).toBeInTheDocument()
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("fetch falla: error explícito y sin navegación", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("caída de red"));

    const { getByText } = await clickCreate();

    await waitFor(() =>
      expect(getByText(/caída de red/)).toBeInTheDocument()
    );
    expect(mockPush).not.toHaveBeenCalled();
  });
});
