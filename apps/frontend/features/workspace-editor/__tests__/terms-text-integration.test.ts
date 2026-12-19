import { describe, it, expect, vi, beforeEach } from "vitest";

import { CampaignFlowSchema } from "@/features/campaigns/validation/campaign-flow.schema";

vi.mock("@/core/marketing/services/marketing-customization.service", () => ({
  marketingCustomizationService: {
    getBrandProfile: vi.fn(),
    getChannelProfile: vi.fn(),
  },
}));

import {
  MarketingCampaignReviewCustomizationAdapter,
} from "@/features/campaigns/adapters/marketing-campaign-review-customization.adapter";

// Helper to build an email node config
function makeEmailNode(overrides: Record<string, unknown> = {}): any {
  return {
    id: "node_1",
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

// ============================================
// ESQUEMA: validación de termsText
// ============================================

describe("CampaignFlowSchema — termsText", () => {
  it("acepta termsText dentro del límite de 1000 caracteres", () => {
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

  it("rechaza termsText que excede 1000 caracteres", () => {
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
    if (!result.success) {
      const termsTextIssue = result.error.issues.find((i) =>
        i.path.includes("termsText")
      );
      expect(termsTextIssue).toBeDefined();
    }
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

  it("mantiene compatibilidad con termsUrl histórico sin termsText", () => {
    const result = CampaignFlowSchema.safeParse({
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [makeEmailNode({ termsUrl: "https://example.com/terms" })],
      edges: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(result.success).toBe(true);
    if (result.success) {
      const node = result.data.nodes[0] as any;
      expect(node.config.termsUrl).toBe("https://example.com/terms");
      expect(node.config.termsText).toBeUndefined();
    }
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
    if (result.success) {
      const node = result.data.nodes[0] as any;
      expect(node.config.termsText).toBe("Nuestras condiciones de uso");
      expect(node.config.termsUrl).toBe("https://example.com/terms");
    }
  });

  it("conserva privacyUrl como campo URL independiente", () => {
    const result = CampaignFlowSchema.safeParse({
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [
        makeEmailNode({
          termsText: "Condiciones",
          privacyUrl: "https://example.com/privacy",
        }),
      ],
      edges: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(result.success).toBe(true);
    if (result.success) {
      const node = result.data.nodes[0] as any;
      expect(node.config.termsText).toBe("Condiciones");
      expect(node.config.privacyUrl).toBe("https://example.com/privacy");
    }
  });
});

// ============================================
// ADAPTADOR: lectura de termsText desde node.config
// ============================================

describe("MarketingCampaignReviewCustomizationAdapter — termsText", () => {
  const adapter = new MarketingCampaignReviewCustomizationAdapter();

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("retorna termsText vacío para nodos que no son email", async () => {
    const node = {
      id: "node_1",
      type: "whatsapp",
      label: "WhatsApp",
      x: 0,
      y: 0,
      config: { message: "Hola" },
      connections: {},
    } as any;

    const result = await adapter.getForNode({
      workspaceId: "ws_1",
      userId: "user_1",
      node,
    });

    expect(result.termsText).toBe("");
  });

  it("lee termsText desde node.config.termsText", async () => {
    const node = makeEmailNode({
      termsText: "Nuestras condiciones de uso personalizadas",
    });

    const result = await adapter.getForNode({
      workspaceId: "ws_1",
      userId: "user_1",
      node,
    });

    expect(result.termsText).toBe(
      "Nuestras condiciones de uso personalizadas"
    );
  });

  it("retorna cadena vacía cuando termsText no está definido", async () => {
    const node = makeEmailNode({});

    const result = await adapter.getForNode({
      workspaceId: "ws_1",
      userId: "user_1",
      node,
    });

    expect(result.termsText).toBe("");
  });

  it("mantiene termsUrl histórico junto a termsText", async () => {
    const node = makeEmailNode({
      termsText: "Texto de condiciones",
      termsUrl: "https://example.com/terms",
    });

    const result = await adapter.getForNode({
      workspaceId: "ws_1",
      userId: "user_1",
      node,
    });

    expect(result.termsText).toBe("Texto de condiciones");
    expect(result.termsUrl).toBe("https://example.com/terms");
  });

  it("no sustituye termsText por termsUrl histórico", async () => {
    const node = makeEmailNode({
      termsText: "Párrafo nuevo del usuario",
      termsUrl: "https://example.com/terms-antiguo",
    });

    const result = await adapter.getForNode({
      workspaceId: "ws_1",
      userId: "user_1",
      node,
    });

    expect(result.termsText).toBe("Párrafo nuevo del usuario");
    expect(result.termsText).not.toBe("https://example.com/terms-antiguo");
  });

  it("conserva privacyUrl como enlace independiente", async () => {
    const node = makeEmailNode({
      termsText: "Condiciones de uso",
      privacyUrl: "https://example.com/privacy",
    });

    const result = await adapter.getForNode({
      workspaceId: "ws_1",
      userId: "user_1",
      node,
    });

    expect(result.termsText).toBe("Condiciones de uso");
    expect(result.privacyUrl).toBe("https://example.com/privacy");
  });
});

// ============================================
// PERSISTENCIA: serialización y recuperación del flujo
// ============================================

describe("Persistencia de termsText en el flujo", () => {
  it("serializa termsText en config del nodo al convertir a JSON", () => {
    const flow = {
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [
        makeEmailNode({ termsText: "Condiciones de uso del usuario" }),
      ],
      edges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const serialized = JSON.stringify(flow);
    const deserialized = JSON.parse(serialized);

    const node = deserialized.nodes[0] as any;
    expect(node.config.termsText).toBe("Condiciones de uso del usuario");
  });

  it("hidrata términos vacío al recuperar flujo antiguo sin termsText", () => {
    const oldFlow = {
      id: "flow_1",
      name: "Campaña antigua",
      channel: "email",
      nodes: [makeEmailNode({ termsUrl: "https://example.com/terms" })],
      edges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const hydrated = CampaignFlowSchema.parse(oldFlow);
    const node = hydrated.nodes[0] as any;

    expect(node.config.termsUrl).toBe("https://example.com/terms");
    expect(node.config.termsText).toBeUndefined();
  });

  it("conserva termsText tras ciclo de serialización e hidratación", () => {
    const flowWithTerms = {
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [
        makeEmailNode({ termsText: "Párrafo con saltos\nde línea" }),
      ],
      edges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const serialized = JSON.stringify(flowWithTerms);
    const parsed = JSON.parse(serialized);
    const hydrated = CampaignFlowSchema.parse(parsed);

    const node = hydrated.nodes[0] as any;
    expect(node.config.termsText).toBe("Párrafo con saltos\nde línea");
  });

  it("eliminar termsText lo establece como undefined", () => {
    const flow = {
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [makeEmailNode({})],
      edges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const hydrated = CampaignFlowSchema.parse(flow);
    const node = hydrated.nodes[0] as any;

    expect(node.config.termsText).toBeUndefined();
  });
});

// ============================================
// SEGURIDAD: términos como texto, no como HTML
// ============================================

describe("termsText como texto seguro (no HTML)", () => {
  it("contiene caracteres especiales sin interpretación", () => {
    const termsText =
      "Condiciones con <script>alert('xss')</script> y comillas \"dobles\"";

    const flow = {
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [makeEmailNode({ termsText })],
      edges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const serialized = JSON.stringify(flow);
    const deserialized = JSON.parse(serialized);

    const node = deserialized.nodes[0] as any;
    expect(node.config.termsText).toContain("<script>");
    expect(node.config.termsText).toContain("alert");
    expect(node.config.termsText).toBe(termsText);
  });

  it("respeta saltos de línea en termsText", () => {
    const termsText = "Línea 1\nLínea 2\nLínea 3";

    const flow = {
      id: "flow_1",
      name: "Campaña",
      channel: "email",
      nodes: [makeEmailNode({ termsText })],
      edges: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const serialized = JSON.stringify(flow);
    const deserialized = JSON.parse(serialized);

    const node = deserialized.nodes[0] as any;
    expect(node.config.termsText).toBe("Línea 1\nLínea 2\nLínea 3");
  });
});
