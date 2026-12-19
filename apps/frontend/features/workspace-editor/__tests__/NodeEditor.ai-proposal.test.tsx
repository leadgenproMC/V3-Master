import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import type { GeneratedContent } from "@/core/ai-engine/contracts/content-generation.contract";
import type { FlowNode } from "@/features/campaigns/types/campaign-flow.types";
import NodeEditor from "../components/NodeEditor";

const existingRichDocument = {
  type: "document" as const,
  version: 1 as const,
  blocks: [
    {
      type: "paragraph" as const,
      fontFamily: "inter" as const,
      fontSize: 16 as const,
      textAlign: "left" as const,
      children: [{ type: "text" as const, text: "Texto anterior" }],
    },
  ],
};

const dictionary = {
  terms: "Términos",
  privacy: "Privacidad",
  placeholderTerms: "Escribe términos...",
  placeholderPrivacy: "URL de privacidad...",
  socialPlatformWarning: "Revisa el contenido antes de publicar.",
};

const whatsappProposal: GeneratedContent = {
  channel: "whatsapp",
  subject: "",
  body: "",
  content: "Texto generado por IA",
  rationale: "",
};

const socialProposal: GeneratedContent = {
  channel: "social",
  subject: "",
  body: "",
  content: "Texto generado por IA",
  rationale: "",
};

const emailProposal: GeneratedContent = {
  channel: "email",
  subject: "Asunto generado",
  body: "Cuerpo generado por IA",
  content: "",
  rationale: "",
};

function stubFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        ok: true,
        assets: [],
        brand: {},
        channels: [],
      }),
    })
  );
}

function renderNode(
  node: FlowNode,
  onGenerateContent = vi.fn().mockResolvedValue(whatsappProposal),
  onUpdate = vi.fn()
) {
  stubFetch();
  render(
    <NodeEditor
      node={node}
      onUpdate={onUpdate}
      onDelete={vi.fn()}
      onGenerateContent={onGenerateContent}
      dictionary={dictionary}
    />
  );
  return { onGenerateContent, onUpdate };
}

async function clickGenerate() {
  fireEvent.click(screen.getByRole("button", { name: "Generar propuesta" }));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function buildRichDocument(text: string) {
  return {
    type: "document" as const,
    version: 1 as const,
    blocks: [
      {
        type: "paragraph" as const,
        fontFamily: "inter" as const,
        fontSize: 16 as const,
        textAlign: "left" as const,
        children: [{ type: "text" as const, text }],
      },
    ],
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("NodeEditor AI proposal application", () => {
  it("replaces the existing rich document when applying an email proposal", async () => {
    const node: FlowNode = {
      id: "email-1",
      type: "email",
      label: "Email",
      x: 0,
      y: 0,
      config: {
        subject: "Asunto anterior",
        body: "Texto anterior",
        richDocument: existingRichDocument,
      },
      connections: {},
    };
    const proposal: GeneratedContent = {
      channel: "email",
      subject: "Asunto nuevo",
      body: "Texto nuevo",
      content: "",
      rationale: "",
    };
    const { onUpdate } = renderNode(node, vi.fn().mockResolvedValue(proposal));
    await clickGenerate();
    fireEvent.click(
      await screen.findByRole("button", { name: "Aplicar al nodo" })
    );

    expect(onUpdate).toHaveBeenCalledWith({
      type: "email",
      config: {
        ...node.config,
        subject: "Asunto nuevo",
        body: "Texto nuevo",
        richDocument: buildRichDocument("Texto nuevo"),
      },
    });
  });

  it("replaces the existing rich document when applying a WhatsApp proposal", async () => {
    const node: FlowNode = {
      id: "whatsapp-1",
      type: "whatsapp",
      label: "WhatsApp",
      x: 0,
      y: 0,
      config: {
        message: "Texto anterior",
        richDocument: existingRichDocument,
      },
      connections: {},
    };
    const proposal: GeneratedContent = {
      channel: "whatsapp",
      subject: "",
      body: "",
      content: "Texto nuevo",
      rationale: "",
    };
    const { onUpdate } = renderNode(node, vi.fn().mockResolvedValue(proposal));
    await clickGenerate();
    fireEvent.click(
      await screen.findByRole("button", { name: "Aplicar al nodo" })
    );

    expect(onUpdate).toHaveBeenCalledWith({
      type: "whatsapp",
      config: {
        ...node.config,
        message: "Texto nuevo",
        richDocument: buildRichDocument("Texto nuevo"),
      },
    });
  });

  it("replaces the existing rich document when applying a social proposal", async () => {
    const node: FlowNode = {
      id: "social-1",
      type: "social",
      label: "Social",
      x: 0,
      y: 0,
      config: {
        platform: "linkedin",
        content: "Texto anterior",
        richDocument: existingRichDocument,
      },
      connections: {},
    };
    const proposal: GeneratedContent = {
      channel: "social",
      subject: "",
      body: "",
      content: "Texto nuevo",
      rationale: "",
    };
    const { onUpdate } = renderNode(node, vi.fn().mockResolvedValue(proposal));
    await clickGenerate();
    fireEvent.click(
      await screen.findByRole("button", { name: "Aplicar al nodo" })
    );

    expect(onUpdate).toHaveBeenCalledWith({
      type: "social",
      config: {
        ...node.config,
        content: "Texto nuevo",
        richDocument: buildRichDocument("Texto nuevo"),
      },
    });
  });

  it("envía solo las preferencias de WhatsApp seleccionadas en la instrucción de generación", async () => {
    const node: FlowNode = {
      id: "whatsapp-prefs",
      type: "whatsapp",
      label: "WhatsApp",
      x: 0,
      y: 0,
      config: { message: "Hola" },
      connections: {},
    };
    const { onGenerateContent } = renderNode(node);

    fireEvent.click(screen.getByRole("button", { name: "Selecciona tono..." }));
    fireEvent.click(screen.getByRole("option", { name: "Formal" }));
    fireEvent.click(screen.getByRole("button", { name: "Selecciona longitud..." }));
    fireEvent.click(screen.getByRole("option", { name: "Corto" }));
    fireEvent.click(screen.getByRole("button", { name: "Selecciona CTA..." }));
    fireEvent.click(screen.getByRole("option", { name: "Visitar sitio web" }));
    fireEvent.change(screen.getByPlaceholderText("Nombre"), {
      target: { value: "Juan" },
    });
    fireEvent.change(screen.getByPlaceholderText("Empresa"), {
      target: { value: "Acme" },
    });
    fireEvent.change(screen.getByPlaceholderText("Cargo"), {
      target: { value: "Gerente" },
    });

    await clickGenerate();

    const instruction = onGenerateContent.mock.lastCall?.[0];
    expect(typeof instruction).toBe("string");
    expect(instruction).toContain("Tono: formal");
    expect(instruction).toContain("Longitud: corto");
    expect(instruction).toContain("CTA: visitar_sitio");
    expect(instruction).toContain("Nombre: Juan");
    expect(instruction).toContain("Empresa: Acme");
    expect(instruction).toContain("Cargo: Gerente");
  });

  it("envía preferencias sociales y la plataforma de node.config en la instrucción", async () => {
    const node: FlowNode = {
      id: "social-prefs",
      type: "social",
      label: "Social",
      x: 0,
      y: 0,
      config: { platform: "instagram", content: "" },
      connections: {},
    };
    const { onGenerateContent } = renderNode(node);

    fireEvent.click(screen.getByRole("button", { name: "Selecciona tono..." }));
    fireEvent.click(screen.getByRole("option", { name: "Promocional" }));
    fireEvent.click(screen.getByRole("button", { name: "Selecciona formato..." }));
    fireEvent.click(screen.getByRole("option", { name: "Carrusel" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Hashtags" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Emojis" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "CTA" }));

    await clickGenerate();

    const instruction = onGenerateContent.mock.lastCall?.[0];
    expect(typeof instruction).toBe("string");
    expect(instruction).toContain("Tono: promocional");
    expect(instruction).toContain("Formato: carrusel");
    expect(instruction).toContain("Hashtags: s\u00ed");
    expect(instruction).toContain("Emojis: s\u00ed");
    expect(instruction).toContain("CTA: s\u00ed");
    expect(instruction).toContain("Plataforma: instagram");
  });

  it("cambiar preferencias de WhatsApp no ejecuta onUpdate", async () => {
    const node: FlowNode = {
      id: "whatsapp-no-update",
      type: "whatsapp",
      label: "WhatsApp",
      x: 0,
      y: 0,
      config: { message: "Hola" },
      connections: {},
    };
    const { onUpdate } = renderNode(node, vi.fn().mockResolvedValue(whatsappProposal));

    expect(onUpdate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Selecciona tono..." }));
    fireEvent.click(screen.getByRole("option", { name: "Urgente" }));
    fireEvent.change(screen.getByPlaceholderText("Nombre"), {
      target: { value: "Juan" },
    });

    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("cambiar preferencias sociales no ejecuta onUpdate", async () => {
    const node: FlowNode = {
      id: "social-no-update",
      type: "social",
      label: "Social",
      x: 0,
      y: 0,
      config: { platform: "linkedin", content: "" },
      connections: {},
    };
    const { onUpdate } = renderNode(node, vi.fn().mockResolvedValue(socialProposal));

    expect(onUpdate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Selecciona tono..." }));
    fireEvent.click(screen.getByRole("option", { name: "Informativo" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Emojis" }));

    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("mantiene las preferencias de IA aisladas por node.id", async () => {
    const nodeA: FlowNode = {
      id: "node-a",
      type: "whatsapp",
      label: "WhatsApp A",
      x: 0,
      y: 0,
      config: {},
      connections: {},
    };
    const nodeB: FlowNode = {
      id: "node-b",
      type: "whatsapp",
      label: "WhatsApp B",
      x: 0,
      y: 0,
      config: {},
      connections: {},
    };
    const onGenerateContent = vi.fn().mockResolvedValue(whatsappProposal);
    stubFetch();
    const { rerender } = render(
      <NodeEditor
        node={nodeA}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
        onGenerateContent={onGenerateContent}
        dictionary={dictionary}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Selecciona tono..." }));
    fireEvent.click(screen.getByRole("option", { name: "Formal" }));
    await clickGenerate();
    expect(onGenerateContent).toHaveBeenLastCalledWith(
      expect.stringContaining("Tono: formal")
    );

    rerender(
      <NodeEditor
        node={nodeB}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
        onGenerateContent={onGenerateContent}
        dictionary={dictionary}
      />
    );
    await clickGenerate();
    const instructionB = onGenerateContent.mock.lastCall?.[0];
    expect(instructionB).toBe("");
    expect(instructionB).not.toContain("Tono: formal");

    rerender(
      <NodeEditor
        node={nodeA}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
        onGenerateContent={onGenerateContent}
        dictionary={dictionary}
      />
    );
    await clickGenerate();
    expect(onGenerateContent).toHaveBeenLastCalledWith(
      expect.stringContaining("Tono: formal")
    );
  });

  it("email genera solo con la instrucción libre, sin parámetros adicionales", async () => {
    const node: FlowNode = {
      id: "email-libre",
      type: "email",
      label: "Email",
      x: 0,
      y: 0,
      config: {
        subject: "Asunto",
        body: "Cuerpo",
        richDocument: existingRichDocument,
      },
      connections: {},
    };
    const { onGenerateContent } = renderNode(node, vi.fn().mockResolvedValue(emailProposal));

    await clickGenerate();
    expect(onGenerateContent).toHaveBeenCalledWith("");

    fireEvent.change(
      screen.getByPlaceholderText("Indica el objetivo o tono que buscas (opcional)"),
      { target: { value: "Hola prospecto" } }
    );
    await clickGenerate();

    expect(onGenerateContent).toHaveBeenLastCalledWith("Hola prospecto");
    expect(onGenerateContent).not.toHaveBeenLastCalledWith(
      expect.stringContaining("Tono:")
    );
  });
});
