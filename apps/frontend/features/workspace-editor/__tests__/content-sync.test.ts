import { describe, it, expect } from "vitest";
import {
  derivePlainTextFromRich,
  syncLegacyFromRich,
  getLegacyFieldValue,
  setLegacyFieldValue,
  validatePersistenceConsistency,
  importLegacyToRich,
  removeRichDocument,
} from "@/features/campaigns/adapters/content-sync";
import type {
  RichTextDocument,
  NodeConfigWithRich,
} from "@/features/campaigns/types/rich-document.types";

function makeParagraph(text: string, bold = false): any {
  return {
    type: "paragraph",
    fontFamily: "inter" as const,
    fontSize: 16 as const,
    textAlign: "left" as const,
    children: [{ type: "text" as const, text, ...(bold ? { bold: true } : {}) }],
  };
}

function makeDocument(blocks: any[]): RichTextDocument {
  return { type: "document", version: 1, blocks };
}

// ============================================
// DERIVE PLAIN TEXT FROM RICH (M-01-b)
// ============================================

describe("derivePlainTextFromRich (M-01-b)", () => {
  it("deriva texto plano de un párrafo simple", () => {
    const doc = makeDocument([makeParagraph("Hola mundo")]);
    expect(derivePlainTextFromRich(doc)).toBe("Hola mundo");
  });

  it("deriva texto plano de múltiples bloques con salto de línea", () => {
    const doc = makeDocument([
      makeParagraph("Primera línea"),
      makeParagraph("Segunda línea"),
    ]);
    expect(derivePlainTextFromRich(doc)).toBe("Primera línea\n\nSegunda línea");
  });

  it("deriva texto plano de bloque vacío", () => {
    const doc = makeDocument([
      makeParagraph(""),
    ]);
    expect(derivePlainTextFromRich(doc)).toBe("");
  });

  it("ignora formato (negrita/cursiva) al derivar texto plano", () => {
    const doc = makeDocument([
      {
        type: "paragraph",
        fontFamily: "inter",
        fontSize: 16,
        textAlign: "left",
        children: [
          { type: "text", text: "Hola ", bold: true },
          { type: "text", text: "mundo", italic: true },
        ],
      },
    ]);
    expect(derivePlainTextFromRich(doc)).toBe("Hola mundo");
  });

  it("deriva texto plano de enlaces con URL", () => {
    const doc = makeDocument([
      {
        type: "paragraph",
        fontFamily: "inter",
        fontSize: 16,
        textAlign: "left",
        children: [
          {
            type: "link",
            href: "https://example.com",
            children: [{ type: "text", text: "Visita ejemplo" }],
          },
        ],
      },
    ]);
    // Extrae solo el texto visible del enlace, sin la URL
    expect(derivePlainTextFromRich(doc)).toBe("Visita ejemplo");
  });
});

// ============================================
// SYNC LEGACY FROM RICH (M-01-b)
// ============================================

describe("syncLegacyFromRich (M-01-b)", () => {
  const emailConfig: NodeConfigWithRich = {
    richDocument: makeDocument([makeParagraph("Contenido enriquecido")]),
    subject: "Asunto independiente",
    body: "Contenido legacy previo",
  };

  it("no sincroniza sin confirmación explícita", () => {
    const result = syncLegacyFromRich(emailConfig, "email", false);
    expect(result.confirmed).toBe(false);
    expect(result.warning).toContain("confirmación explícita");
    // body no debe cambiar
    expect(result.config.body).toBe("Contenido legacy previo");
  });

  it("sincroniza con confirmación explícita", () => {
    const result = syncLegacyFromRich(emailConfig, "email", true);
    expect(result.confirmed).toBe(true);
    expect(result.config.body).toBe("Contenido enriquecido");
    // subject independiente no debe cambiar
    expect(result.config.subject).toBe("Asunto independiente");
  });

  it("no toca subject (independiente)", () => {
    const result = syncLegacyFromRich(emailConfig, "email", true);
    expect(result.config.subject).toBe("Asunto independiente");
  });

  it("retorna config sin cambios si no hay richDocument", () => {
    const configWithoutRich: NodeConfigWithRich = {
      subject: "Asunto",
      body: "Body legacy",
    };
    const result = syncLegacyFromRich(configWithoutRich, "email", true);
    expect(result.confirmed).toBe(false);
    expect(result.config.body).toBe("Body legacy");
  });
});

// ============================================
// GET/SET LEGACY FIELD VALUE (M-01-b)
// ============================================

describe("getLegacyFieldValue / setLegacyFieldValue (M-01-b)", () => {
  const emailConfig: NodeConfigWithRich = {
    richDocument: makeDocument([makeParagraph("Texto")]),
    body: "Body legacy",
    message: "Mensaje legacy",
    content: "Contenido legacy",
  };

  it("obtiene body para email", () => {
    expect(getLegacyFieldValue(emailConfig, "email")).toBe("Body legacy");
  });

  it("obtiene message para whatsapp", () => {
    expect(getLegacyFieldValue(emailConfig, "whatsapp")).toBe("Mensaje legacy");
  });

  it("obtiene content para social", () => {
    expect(getLegacyFieldValue(emailConfig, "social")).toBe("Contenido legacy");
  });

  it("establece body para email", () => {
    const result = setLegacyFieldValue(emailConfig, "email", "Nuevo body");
    expect(result.body).toBe("Nuevo body");
    // subject no debe tocarse
    expect(result.subject).toBeUndefined();
  });

  it("establece message para whatsapp", () => {
    const result = setLegacyFieldValue(emailConfig, "whatsapp", "Nuevo mensaje");
    expect(result.message).toBe("Nuevo mensaje");
  });

  it("establece content para social", () => {
    const result = setLegacyFieldValue(emailConfig, "social", "Nuevo contenido");
    expect(result.content).toBe("Nuevo contenido");
  });
});

// ============================================
// VALIDATE PERSISTENCE CONSISTENCY (M-01-b)
// ============================================

describe("validatePersistenceConsistency (M-01-b)", () => {
  it("detecta consistencia cuando body coincide", () => {
    const doc = makeDocument([makeParagraph("Texto plano")]);
    const config: NodeConfigWithRich = {
      richDocument: doc,
      body: "Texto plano",
    };
    const result = validatePersistenceConsistency(config);
    expect(result.consistent).toBe(true);
    expect(result.conflictingFields).toEqual([]);
  });

  it("detecta inconsistencia cuando body difiere", () => {
    const doc = makeDocument([makeParagraph("Texto plano")]);
    const config: NodeConfigWithRich = {
      richDocument: doc,
      body: "Texto diferente",
    };
    const result = validatePersistenceConsistency(config);
    expect(result.consistent).toBe(false);
    expect(result.conflictingFields).toContain("body");
    expect(result.warnings).toContain("richDocument y body no están sincronizados");
  });

  it("detecta inconsistencia en message", () => {
    const doc = makeDocument([makeParagraph("Texto plano")]);
    const config: NodeConfigWithRich = {
      richDocument: doc,
      message: "Mensaje diferente",
    };
    const result = validatePersistenceConsistency(config);
    expect(result.consistent).toBe(false);
    expect(result.conflictingFields).toContain("message");
  });

  it("detecta inconsistencia en content", () => {
    const doc = makeDocument([makeParagraph("Texto plano")]);
    const config: NodeConfigWithRich = {
      richDocument: doc,
      content: "Contenido diferente",
    };
    const result = validatePersistenceConsistency(config);
    expect(result.consistent).toBe(false);
    expect(result.conflictingFields).toContain("content");
  });

  it("es consistente cuando richDocument no existe", () => {
    const config: NodeConfigWithRich = {
      body: "Body legacy",
      message: "Mensaje legacy",
      content: "Contenido legacy",
    };
    const result = validatePersistenceConsistency(config);
    expect(result.consistent).toBe(true);
  });
});

// ============================================
// IMPORT LEGACY TO RICH (B-02)
// ============================================

describe("importLegacyToRich (B-02)", () => {
  it("convierte texto plano a documento con párrafos", () => {
    const result = importLegacyToRich("Línea 1\nLínea 2", "email");
    expect(result.document.blocks.length).toBe(2);
    expect(result.document.blocks[0].type).toBe("paragraph");
    expect((result.document.blocks[0] as any).children[0].text).toBe("Línea 1");
    expect((result.document.blocks[1] as any).children[0].text).toBe("Línea 2");
  });

  it("detecta negrita Markdown y advierte pérdida", () => {
    const result = importLegacyToRich("Texto **negrita** aquí", "email");
    expect(result.warnings.some((w) => w.includes("Negrita"))).toBe(true);
  });

  it("detecta listas numeradas y advierte pérdida", () => {
    const result = importLegacyToRich("1. Primero\n2. Segundo", "email");
    expect(result.warnings.some((w) => w.includes("Listas numeradas"))).toBe(true);
  });

  it("convierte URL en línea completa a enlace", () => {
    const result = importLegacyToRich("https://example.com", "email");
    const block = result.document.blocks[0];
    expect((block as any).children[0].type).toBe("link");
    expect((block as any).children[0].href).toBe("https://example.com");
  });

  it("usa tamaño de fuente 16 para email", () => {
    const result = importLegacyToRich("Texto", "email");
    expect(result.document.blocks[0].fontSize).toBe(16);
  });

  it("usa tamaño de fuente 14 para whatsapp", () => {
    const result = importLegacyToRich("Texto", "whatsapp");
    expect(result.document.blocks[0].fontSize).toBe(14);
  });
});

// ============================================
// REMOVE RICH DOCUMENT (B-01)
// ============================================

describe("removeRichDocument (B-01)", () => {
  it("elimina richDocument y regenera legacy desde copia", () => {
    const doc = makeDocument([makeParagraph("Contenido a preservar")]);
    const config: NodeConfigWithRich = {
      richDocument: doc,
      body: "Body previo",
    };
    const result = removeRichDocument(config, doc);
    expect(result.preserved).toBe(true);
    expect(result.config.richDocument).toBeUndefined();
    expect(result.config.body).toBe("Contenido a preservar");
  });

  it("no elimina richDocument sin copia persistente", () => {
    const doc = makeDocument([makeParagraph("Contenido")]);
    const config: NodeConfigWithRich = {
      richDocument: doc,
      body: "Body previo",
    };
    const result = removeRichDocument(config, null);
    expect(result.preserved).toBe(false);
    expect(result.config.richDocument).toBeDefined();
    expect(result.warning).toContain("contenido enriquecido se perdería");
  });
});
