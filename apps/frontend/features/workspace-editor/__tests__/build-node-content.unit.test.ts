import { describe, it, expect } from "vitest";

import {
  buildNodeEmailHtml,
  buildNodeSocialText,
  buildNodeWhatsAppText,
  getSocialPlatformWarnings,
} from "@/features/campaigns/adapters/build-node-content";
import { CampaignFlowSchema } from "@/features/campaigns/validation/campaign-flow.schema";

// ============================================================================
// Helpers — nodos de prueba (mínimos, solo campos necesarios)
// ============================================================================

function makeEmailNode(overrides: Record<string, unknown> = {}): any {
  return {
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
  };
}

function makeWhatsAppNode(overrides: Record<string, unknown> = {}): any {
  return {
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
  };
}

function makeSocialNode(overrides: Record<string, unknown> = {}): any {
  return {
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
  };
}

// ============================================================================
// buildNodeEmailHtml — Email (regresión, comportamiento aprobado)
// ============================================================================

describe("buildNodeEmailHtml — email (función de producción)", () => {
  it("incorpora termsText como HTML escapado en email", () => {
    const node = makeEmailNode({ termsText: "Términos de email" });
    const result = buildNodeEmailHtml(node);
    expect(result).toContain("Términos de email");
    expect(result).toContain("<p");
    expect(result).toContain("</p>");
  });

  it("escapa caracteres peligrosos en email (XSS)", () => {
    const node = makeEmailNode({ termsText: "<script>alert('xss')</script>" });
    const result = buildNodeEmailHtml(node);
    expect(result).toContain("&lt;script&gt;");
    expect(result).not.toContain("<script>");
  });

  it("convierte saltos de línea a <br>", () => {
    const node = makeEmailNode({ termsText: "Línea 1\nLínea 2" });
    const result = buildNodeEmailHtml(node);
    expect(result).toContain("Línea 1<br>Línea 2");
  });

  it("no genera párrafo vacío cuando termsText está vacío", () => {
    const node = makeEmailNode({ termsText: "" });
    const result = buildNodeEmailHtml(node);
    expect(result).not.toMatch(/<p[^>]*>\s*<\/p>/);
  });

  it("no genera párrafo cuando termsText es solo espacios", () => {
    const node = makeEmailNode({ termsText: "   " });
    const result = buildNodeEmailHtml(node);
    expect(result).not.toMatch(/<p[^>]*>/);
  });

  it("devuelve solo el body cuando no hay termsText", () => {
    const node = makeEmailNode({});
    const result = buildNodeEmailHtml(node);
    expect(result).toContain("Cuerpo del mensaje");
    expect(result).not.toMatch(/<p[^>]*>/);
  });

  it("aislamiento: HTML del nodo A no contiene termsText del nodo B", () => {
    const nodeA = makeEmailNode({ termsText: "Condiciones A" });
    const nodeB = makeEmailNode({ termsText: "Condiciones B" });
    const htmlA = buildNodeEmailHtml(nodeA);
    const htmlB = buildNodeEmailHtml(nodeB);
    expect(htmlA).toContain("Condiciones A");
    expect(htmlA).not.toContain("Condiciones B");
    expect(htmlB).toContain("Condiciones B");
    expect(htmlB).not.toContain("Condiciones A");
  });

  it("mantiene compatibilidad con termsUrl histórico sin termsText", () => {
    const node = makeEmailNode({ termsUrl: "https://example.com/terms" });
    const result = buildNodeEmailHtml(node);
    expect(result).toContain("Cuerpo del mensaje");
    expect(result).not.toMatch(/<p[^>]*>/);
  });
});

// ============================================================================
// buildNodeWhatsAppText — WhatsApp (función de producción)
// ============================================================================

describe("buildNodeWhatsAppText — whatsapp (función de producción)", () => {
  it("devuelve solo el mensaje cuando no hay termsText", () => {
    const node = makeWhatsAppNode();
    const result = buildNodeWhatsAppText(node);
    expect(result).toBe("Hola, este es un mensaje de WhatsApp");
    expect(result).not.toMatch(/\n\n/);
  });

  it("devuelve mensaje vacío cuando message está vacío y no hay termsText", () => {
    const node = makeWhatsAppNode({ message: "" });
    const result = buildNodeWhatsAppText(node);
    expect(result).toBe("");
  });

  it("incorpora termsText al mensaje con salto de línea doble", () => {
    const node = makeWhatsAppNode({ termsText: "Términos de uso de WhatsApp" });
    const result = buildNodeWhatsAppText(node);
    expect(result).toBe(
      "Hola, este es un mensaje de WhatsApp\n\nTérminos de uso de WhatsApp"
    );
  });

  it("no interpreta termsText como HTML en WhatsApp (texto plano)", () => {
    const node = makeWhatsAppNode({
      termsText: "<script>alert('xss')</script>",
    });
    const result = buildNodeWhatsAppText(node);
    expect(result).toContain("<script>");
    expect(result).toContain("alert");
    expect(result).not.toContain("&lt;");
    expect(result).not.toContain("&gt;");
  });

  it("preserva saltos de línea en termsText de WhatsApp", () => {
    const node = makeWhatsAppNode({
      termsText: "Línea 1\nLínea 2",
    });
    const result = buildNodeWhatsAppText(node);
    expect(result).toContain("Línea 1\nLínea 2");
  });

  it("no genera separador vacío cuando termsText está vacío", () => {
    const node = makeWhatsAppNode({ termsText: "" });
    const result = buildNodeWhatsAppText(node);
    expect(result).toBe("Hola, este es un mensaje de WhatsApp");
    expect(result).not.toMatch(/\n\n/);
  });

  it("no genera separador cuando termsText es solo espacios", () => {
    const node = makeWhatsAppNode({ termsText: "   " });
    const result = buildNodeWhatsAppText(node);
    expect(result).toBe("Hola, este es un mensaje de WhatsApp");
    expect(result).not.toMatch(/\n\n/);
  });

  it("respeta términos largos hasta 1000 caracteres", () => {
    const longText = "A".repeat(1000);
    const node = makeWhatsAppNode({ termsText: longText });
    const result = buildNodeWhatsAppText(node);
    expect(result).toContain(longText);
  });

  it("aislamiento: términos del nodo A no aparecen en el nodo B", () => {
    const nodeA = makeWhatsAppNode({ termsText: "Términos A" });
    const nodeB = makeWhatsAppNode({ termsText: "Términos B" });
    const resultA = buildNodeWhatsAppText(nodeA);
    const resultB = buildNodeWhatsAppText(nodeB);
    expect(resultA).toContain("Términos A");
    expect(resultA).not.toContain("Términos B");
    expect(resultB).toContain("Términos B");
    expect(resultB).not.toContain("Términos A");
  });

  it("conserva formato nativo de WhatsApp intencionado (* _ ~ \\) sin escape", () => {
    const node = makeWhatsAppNode({
      termsText: "*negrita* _cursiva_ ~tachado~ \\literal",
    });
    const result = buildNodeWhatsAppText(node);
    expect(result).toContain("*negrita*");
    expect(result).toContain("_cursiva_");
    expect(result).toContain("~tachado~");
    expect(result).toContain("\\literal");
  });
});

// ============================================================================
// buildNodeSocialText — Redes sociales (función de producción)
// ============================================================================

describe("buildNodeSocialText — social (función de producción)", () => {
  it("devuelve solo el contenido cuando no hay termsText", () => {
    const node = makeSocialNode();
    const result = buildNodeSocialText(node);
    expect(result).toBe("Este es un post de redes sociales");
    expect(result).not.toMatch(/\n\n/);
  });

  it("devuelve contenido vacío cuando content está vacío y no hay termsText", () => {
    const node = makeSocialNode({ content: "" });
    const result = buildNodeSocialText(node);
    expect(result).toBe("");
  });

  it("incorpora termsText al contenido con salto de línea doble", () => {
    const node = makeSocialNode({
      termsText: "Términos de uso de la red social",
    });
    const result = buildNodeSocialText(node);
    expect(result).toBe(
      "Este es un post de redes sociales\n\nTérminos de uso de la red social"
    );
  });

  it("no interpreta termsText como HTML en redes sociales (texto plano)", () => {
    const node = makeSocialNode({
      termsText: "<script>alert('xss')</script>",
    });
    const result = buildNodeSocialText(node);
    expect(result).toContain("<script>");
    expect(result).toContain("alert");
    expect(result).not.toContain("&lt;");
    expect(result).not.toContain("&gt;");
  });

  it("preserva saltos de línea en termsText de redes sociales", () => {
    const node = makeSocialNode({
      termsText: "Línea 1\nLínea 2",
    });
    const result = buildNodeSocialText(node);
    expect(result).toContain("Línea 1\nLínea 2");
  });

  it("no genera separador vacío cuando termsText está vacío", () => {
    const node = makeSocialNode({ termsText: "" });
    const result = buildNodeSocialText(node);
    expect(result).toBe("Este es un post de redes sociales");
    expect(result).not.toMatch(/\n\n/);
  });

  it("respeta términos largos hasta 1000 caracteres", () => {
    const longText = "A".repeat(1000);
    const node = makeSocialNode({ termsText: longText });
    const result = buildNodeSocialText(node);
    expect(result).toContain(longText);
  });

  it("aislamiento: términos del nodo A no aparecen en el nodo B", () => {
    const nodeA = makeSocialNode({ termsText: "Términos A" });
    const nodeB = makeSocialNode({ termsText: "Términos B" });
    const resultA = buildNodeSocialText(nodeA);
    const resultB = buildNodeSocialText(nodeB);
    expect(resultA).toContain("Términos A");
    expect(resultA).not.toContain("Términos B");
    expect(resultB).toContain("Términos B");
    expect(resultB).not.toContain("Términos A");
  });

  it("no trunca términos ni contenido silenciosamente", () => {
    const node = makeSocialNode({
      content: "Contenido completo del post",
      termsText: "Términos completos de uso",
    });
    const result = buildNodeSocialText(node);
    expect(result).toContain("Contenido completo del post");
    expect(result).toContain("Términos completos de uso");
  });
});

// ============================================================================
// getSocialPlatformWarnings — advertencias informativas (no bloqueantes)
// ============================================================================

describe("getSocialPlatformWarnings — advertencias de plataforma", () => {
  it("retorna advertencia para LinkedIn", () => {
    const node = makeSocialNode({ platform: "linkedin" });
    const warnings = getSocialPlatformWarnings(node);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].platform).toBe("linkedin");
    expect(warnings[0].nonBlocking).toBe(true);
  });

  it("retorna advertencia para Twitter/X", () => {
    const node = makeSocialNode({ platform: "twitter" });
    const warnings = getSocialPlatformWarnings(node);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].platform).toBe("twitter");
    expect(warnings[0].nonBlocking).toBe(true);
  });

  it("retorna advertencia para Instagram", () => {
    const node = makeSocialNode({ platform: "instagram" });
    const warnings = getSocialPlatformWarnings(node);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].platform).toBe("instagram");
    expect(warnings[0].nonBlocking).toBe(true);
  });

  it("retorna advertencia para Facebook", () => {
    const node = makeSocialNode({ platform: "facebook" });
    const warnings = getSocialPlatformWarnings(node);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].platform).toBe("facebook");
    expect(warnings[0].nonBlocking).toBe(true);
  });

  it("no retorna advertencias cuando no hay plataforma definida", () => {
    const node = makeSocialNode({});
    delete node.config.platform;
    const warnings = getSocialPlatformWarnings(node);
    expect(warnings).toHaveLength(0);
  });
});

// ============================================================================
// Validación defensiva — datos inesperados en buildNode*
// ============================================================================

describe("buildNode* — validación defensiva (datos inesperados)", () => {
  it("buildNodeWhatsAppText con termsText no-string no lanza error", () => {
    const node = makeWhatsAppNode({ termsText: 12345 as unknown as string });
    const result = buildNodeWhatsAppText(node);
    expect(result).toBe("Hola, este es un mensaje de WhatsApp");
  });

  it("buildNodeSocialText con termsText no-string no lanza error", () => {
    const node = makeSocialNode({ termsText: null as unknown as string });
    const result = buildNodeSocialText(node);
    expect(result).toBe("Este es un post de redes sociales");
  });

  it("buildNodeEmailHtml con termsText no-string no lanza error", () => {
    const node = makeEmailNode({ termsText: true as unknown as string });
    const result = buildNodeEmailHtml(node);
    expect(result).toContain("Cuerpo del mensaje");
    expect(result).not.toMatch(/<p[^>]*>/);
  });

  it("buildNodeWhatsAppText con termsText undefined devuelve solo message", () => {
    const node = makeWhatsAppNode({ termsText: undefined as unknown as string });
    const result = buildNodeWhatsAppText(node);
    expect(result).toBe("Hola, este es un mensaje de WhatsApp");
  });
});

// ============================================================================
// Validación Zod — termsText en todos los canales (esquema real)
// ============================================================================

describe("CampaignFlowSchema — termsText (esquema de producción)", () => {
  it("acepta termsText en nodo Email dentro del límite", () => {
    const result = CampaignFlowSchema.safeParse({
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [makeEmailNode({ termsText: "A".repeat(500) })],
      edges: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(result.success).toBe(true);
  });

  it("rechaza termsText que excede 1000 caracteres en Email", () => {
    const result = CampaignFlowSchema.safeParse({
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [makeEmailNode({ termsText: "A".repeat(1001) })],
      edges: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(result.success).toBe(false);
  });

  it("acepta termsText opcional (ausente)", () => {
    const result = CampaignFlowSchema.safeParse({
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [makeEmailNode({})],
      edges: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(result.success).toBe(true);
  });

  it("acepta tanto termsText como termsUrl simultáneamente", () => {
    const result = CampaignFlowSchema.safeParse({
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [
        makeEmailNode({
          termsText: "Nuestras condiciones de uso",
          termsUrl: "https://example.com/terms",
        }),
      ],
      edges: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(result.success).toBe(true);
  });
});
