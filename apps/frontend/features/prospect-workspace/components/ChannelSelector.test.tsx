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

let ChannelSelector: any;

beforeEach(async () => {
  vi.resetAllMocks();
  mockUseRouter.mockReturnValue({ push: mockPush } as any);
  mockUseParams.mockReturnValue({
    locale: "es",
    workspaceId: "ws-1",
  } as any);
  const mod = await import("./ChannelSelector");
  ChannelSelector = mod.default;
});

afterEach(() => {
  vi.restoreAllMocks();
});

const defaultProps = {
  workspaceId: "ws-1" as string,
  prospectWorkspaceId: "lead-1" as string,
  locale: "es" as string,
  selectedChannel: null as string | null,
  onChannelSelect: vi.fn(),
};

function renderSelector(props = defaultProps) {
  return render(React.createElement(ChannelSelector, props));
}

describe("ChannelSelector", () => {
  it("muestra exactamente tres canales en tres columnas", () => {
    renderSelector();

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBe(3);

    const labels = ["Email Marketing", "WhatsApp Marketing", "Redes Sociales Marketing"];
    labels.forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it("seleccionar un canal no navega a otra ruta", () => {
    const onChannelSelect = vi.fn();
    renderSelector({ ...defaultProps, onChannelSelect });

    const emailButton = screen.getByText("Email Marketing").closest("button");
    fireEvent.click(emailButton!);

    expect(onChannelSelect).toHaveBeenCalledWith("email");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("muestra estado seleccionado inequívoco tras elegir canal", () => {
    const onChannelSelect = vi.fn();
    renderSelector({ ...defaultProps, selectedChannel: "whatsapp", onChannelSelect });

    expect(screen.getByText("Canal seleccionado")).toBeInTheDocument();
    expect(screen.getByText("Seleccionada")).toBeInTheDocument();
    // El label del canal seleccionado aparece en la tarjeta deshabilitada
    const selectedCard = screen.getByText("Seleccionada").closest("button");
    expect(selectedCard).toHaveAttribute("disabled");
  });

  it("permite cambiar de canal sin abandonar la página", () => {
    const onChannelSelect = vi.fn();
    renderSelector({ ...defaultProps, selectedChannel: "email", onChannelSelect });

    const whatsappButton = screen.getByText("WhatsApp Marketing").closest("button");
    fireEvent.click(whatsappButton!);

    expect(onChannelSelect).toHaveBeenCalledWith("whatsapp");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("deshabilita el botón del canal ya seleccionado", () => {
    renderSelector({ ...defaultProps, selectedChannel: "social" });

    const buttons = screen.getAllByRole("button");
    const socialButton = buttons.find((b) =>
      b.textContent?.includes("Redes Sociales Marketing")
    );
    expect(socialButton).toHaveAttribute("disabled");
  });
});
