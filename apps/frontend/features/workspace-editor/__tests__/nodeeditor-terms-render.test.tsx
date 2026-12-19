import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";

import NodeEditor from "../components/NodeEditor";

const dictionary = {
  terms: "Condiciones de uso",
  privacy: "Política de privacidad",
  placeholderTerms: "Escribe tus condiciones de uso",
  placeholderPrivacy: "URL de privacidad",
  socialPlatformWarning: "Los límites de caracteres de esta plataforma no se pueden verificar automáticamente.",
};

const baseNode = {
  id: "node_1",
  label: "Nodo",
  x: 0,
  y: 0,
  config: {},
  connections: {},
};

describe("NodeEditor lee dictionary.terms sin TypeError", () => {
  it("nodo email: renderiza etiqueta terms sin leer undefined.terms", () => {
    const node = { ...baseNode, type: "email" };
    const { container } = render(
      <NodeEditor
        node={node as any}
        onUpdate={() => {}}
        onDelete={() => {}}
        dictionary={dictionary as any}
      />
    );
    expect(container).toBeDefined();
    expect(container.textContent).toContain("Condiciones de uso");
  });

  it("nodo whatsapp: renderiza etiqueta terms sin leer undefined.terms", () => {
    const node = { ...baseNode, type: "whatsapp" };
    const { container } = render(
      <NodeEditor
        node={node as any}
        onUpdate={() => {}}
        onDelete={() => {}}
        dictionary={dictionary as any}
      />
    );
    expect(container).toBeDefined();
    expect(container.textContent).toContain("Condiciones de uso");
  });

  it("nodo social: renderiza etiqueta terms sin leer undefined.terms", () => {
    const node = { ...baseNode, type: "social" };
    const { container } = render(
      <NodeEditor
        node={node as any}
        onUpdate={() => {}}
        onDelete={() => {}}
        dictionary={dictionary as any}
      />
    );
    expect(container).toBeDefined();
    expect(container.textContent).toContain("Condiciones de uso");
  });

  it("lanza error si dictionary es undefined (documenta el contrato roto previo)", () => {
    const node = { ...baseNode, type: "email" };
    expect(() =>
      render(
        <NodeEditor
          node={node as any}
          onUpdate={() => {}}
          onDelete={() => {}}
          dictionary={undefined as any}
        />
      )
    ).toThrow();
  });
});
