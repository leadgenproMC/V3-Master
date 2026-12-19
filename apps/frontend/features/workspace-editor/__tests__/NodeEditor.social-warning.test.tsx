import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";

import NodeEditor from "@/features/workspace-editor/components/NodeEditor";

// Diccionarios reales del proyecto
const dictES = {
  terms: "Términos",
  privacy: "Privacidad",
  placeholderTerms: "Escribe términos...",
  placeholderPrivacy: "URL de privacidad...",
  socialPlatformWarning:
    "Los límites de caracteres de esta plataforma no se pueden verificar automáticamente. Revisa el contenido antes de publicar.",
};

const dictEN = {
  terms: "Terms",
  privacy: "Privacy",
  placeholderTerms: "Write terms...",
  placeholderPrivacy: "Privacy URL...",
  socialPlatformWarning:
    "Character limits for this platform cannot be verified automatically. Review the content before publishing.",
};

const dictIT = {
  terms: "Termini",
  privacy: "Privacy",
  placeholderTerms: "Scrivi i termini...",
  placeholderPrivacy: "URL privacy...",
  socialPlatformWarning:
    "I limiti di caratteri di questa piattaforma non possono essere verificati automaticamente. Rivedi il contenuto prima di pubblicare.",
};

// Mock fetch to avoid API calls in NodeEditor's useEffect
const mockFetch = vi.fn();
beforeEach(() => {
  mockFetch.mockResolvedValue({
    ok: true,
    json: vi.fn().mockResolvedValue({}),
  } as unknown as Response);
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  mockFetch.mockClear();
});

const makeSocialNode = (overrides: Record<string, unknown> = {}): any => ({
  id: "node_social_1",
  type: "social",
  label: "Social",
  x: 0,
  y: 0,
  config: {
    platform: "instagram",
    content: "Este es un post de redes sociales",
    ...overrides,
  },
  connections: {},
});

const makeEmailNode = (overrides: Record<string, unknown> = {}): any => ({
  id: "node_email_1",
  type: "email",
  label: "Email",
  x: 0,
  y: 0,
  config: {
    subject: "Asunto",
    body: "Cuerpo del mensaje",
    ...overrides,
  },
  connections: {},
});

const makeWhatsAppNode = (overrides: Record<string, unknown> = {}): any => ({
  id: "node_wa_1",
  type: "whatsapp",
  label: "WhatsApp",
  x: 0,
  y: 0,
  config: {
    message: "Hola, este es un mensaje de WhatsApp",
    ...overrides,
  },
  connections: {},
});

const onUpdate = vi.fn();
const onDelete = vi.fn();

describe("NodeEditor — advertencia de plataforma social", () => {
  // --- Pruebas i18n ES/EN/IT con diccionarios reales ---

  it("ES: muestra la advertencia en español", () => {
    const node = makeSocialNode({ platform: "linkedin" });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictES}
      />
    );
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status.textContent).toContain("caracteres");
    expect(status.textContent).toContain("Revisa el contenido");
  });

  it("EN: muestra la advertencia en inglés", () => {
    const node = makeSocialNode({ platform: "twitter" });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictEN}
      />
    );
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status.textContent).toMatch(/character limits/i);
    expect(status.textContent).toMatch(/review the content/i);
  });

  it("IT: muestra la advertencia en italiano", () => {
    const node = makeSocialNode({ platform: "facebook" });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictIT}
      />
    );
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status.textContent).toContain("limiti di caratteri");
    expect(status.textContent).toContain("Rivedi il contenuto");
  });

  // --- Pruebas de aparición y desaparición (mantenidas) ---

  it("muestra la advertencia cuando el nodo social tiene plataforma definida", () => {
    const node = makeSocialNode({ platform: "linkedin" });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictES}
      />
    );
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status.textContent).toContain("caracteres");
  });

  it("muestra la advertencia para Twitter/X", () => {
    const node = makeSocialNode({ platform: "twitter" });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictES}
      />
    );
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status.textContent).toContain("caracteres");
  });

  it("muestra la advertencia para Facebook", () => {
    const node = makeSocialNode({ platform: "facebook" });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictES}
      />
    );
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status.textContent).toContain("caracteres");
  });

  it("no muestra la advertencia cuando el nodo social no tiene plataforma", () => {
    const node = makeSocialNode({ platform: undefined as unknown as string });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictES}
      />
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("no muestra la advertencia en nodos de email", () => {
    const node = makeEmailNode({ termsText: "Términos de email" });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictES}
      />
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("no muestra la advertencia en nodos de WhatsApp", () => {
    const node = makeWhatsAppNode({ termsText: "Términos de WhatsApp" });
    render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dictionary={dictES}
      />
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
