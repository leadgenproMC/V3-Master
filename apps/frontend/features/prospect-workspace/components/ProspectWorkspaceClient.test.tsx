import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import React from "react";

const mockPush = vi.fn();
const mockUseRouter = vi.fn(() => ({ push: mockPush }));
const mockUseParams = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: mockUseRouter,
  useParams: mockUseParams,
}));

const mockAIInteraction: any = vi.fn();
const mockChannelSelector: any = vi.fn();
const mockStrategyPanel: any = vi.fn();

vi.mock("./ProspectAIInteraction", () => ({
  default: mockAIInteraction,
}));
vi.mock("./ChannelSelector", () => ({
  default: mockChannelSelector,
}));
vi.mock("./ProspectStrategyPanel", () => ({
  default: mockStrategyPanel,
}));

let ProspectWorkspaceClient: any;

beforeEach(async () => {
  vi.resetAllMocks();
  mockUseRouter.mockReturnValue({ push: mockPush } as any);
  mockUseParams.mockReturnValue({
    locale: "es",
    workspaceId: "ws-1",
  } as any);
  const mod = await import("./ProspectWorkspaceClient");
  ProspectWorkspaceClient = mod.default;
});

afterEach(() => {
  vi.restoreAllMocks();
});

const mockWorkspace = {
  id: "lead-1",
  workspaceId: "ws-1",
  prospectId: "lead-1",
  status: "active",
  createdAt: "2026-01-01T00:00:00Z",
  prospect: {
    id: "lead-1",
    companyName: "Acme Corp",
    niche: "Tecnología",
    location: "Madrid",
    website: "https://acme.com",
    email: "contact@acme.com",
    phone: "+34 600 000 000",
    qualification: "Oportunidad",
    status: "active",
  },
};

function renderClient(workspace = mockWorkspace) {
  return render(
    React.createElement(ProspectWorkspaceClient, {
      workspace,
      locale: "es",
    })
  );
}

describe("ProspectWorkspaceClient", () => {
  it("renderiza la conversación IA como primer elemento funcional", () => {
    renderClient();

    expect(mockAIInteraction).toHaveBeenCalled();
    const aiProps = mockAIInteraction.mock.calls[0]?.[0];
    expect(aiProps.workspaceId).toBe("ws-1");
    expect(aiProps.prospectId).toBe("lead-1");
  });

  it("no muestra sección de datos de contacto (resumen del perfil)", () => {
    renderClient();

    expect(screen.queryByText(/Datos de contacto/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sitio web/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Email/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Teléfono/)).not.toBeInTheDocument();
  });

  it("la conversación IA se renderiza antes de la selección de canal", () => {
    renderClient();

    expect(mockAIInteraction).toHaveBeenCalled();
    expect(mockChannelSelector).toHaveBeenCalled();

    const aiCallIndex = mockAIInteraction.mock.invocationCallOrder[0]!;
    const channelCallIndex = mockChannelSelector.mock.invocationCallOrder[0]!;

    expect(aiCallIndex).toBeLessThan(channelCallIndex);
  });

  it("muestra tres canales en tres columnas", () => {
    renderClient();

    expect(mockChannelSelector).toHaveBeenCalled();
    const channelProps = mockChannelSelector.mock.calls[0]?.[0];
    expect(channelProps.workspaceId).toBe("ws-1");
    expect(channelProps.prospectWorkspaceId).toBe("lead-1");
  });

  it("muestra preparación estratégica tras selección de canal", () => {
    mockChannelSelector.mockImplementation(({ onChannelSelect }: { onChannelSelect: any }) => {
      return React.createElement("button", {
        onClick: () => onChannelSelect("email"),
        "data-testid": "select-email",
      });
    });

    const { getByTestId } = renderClient();

    fireEvent.click(getByTestId("select-email"));

    expect(mockStrategyPanel).toHaveBeenCalled();
  });

  it("muestra enlace de handoff a Workspace Editor tras seleccionar estrategia", () => {
    mockChannelSelector.mockImplementation(({ onChannelSelect }: { onChannelSelect: any }) => {
      return React.createElement("button", {
        onClick: () => onChannelSelect("email"),
        "data-testid": "select-email",
      });
    });

    mockStrategyPanel.mockImplementation(({ onStrategySelected }: { onStrategySelected: any }) => {
      return React.createElement("button", {
        onClick: () =>
          onStrategySelected({
            strategyResultId: "sr-1",
            strategyOptionId: "so-1",
          }),
        "data-testid": "select-strategy",
      });
    });

    const { getByTestId } = renderClient();

    fireEvent.click(getByTestId("select-email"));
    fireEvent.click(getByTestId("select-strategy"));

    const link = screen.getByRole("link", {
      name: /Abrir Workspace Editor/,
    });
    expect(link).toHaveAttribute(
      "href",
      "/es/workspace/ws-1/workspace-editor?sourceProspectWorkspaceId=lead-1&strategyResultId=sr-1&selectedStrategyOptionId=so-1"
    );
  });
});
