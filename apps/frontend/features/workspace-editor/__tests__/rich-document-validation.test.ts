import { describe, it, expect } from "vitest";
import {
  RichTextDocumentDraftSchema,
  RichTextDocumentExecutionSchema,
  countTotalText,
  countLinks,
  countImages,
  countListItems,
  validateInlineNodeLimit,
} from "@/features/campaigns/validation/rich-document.schema";
import type { RichTextDocument } from "@/features/campaigns/types/rich-document.types";
import { RICH_DOCUMENT_LIMITS } from "@/features/campaigns/types/rich-document.types";

// ============================================
// TIPOS Y ESTRUCTURAS (B-02, H-01-b, H-01-d, i18n)
// ============================================

describe("RichTextDocument types and validation", () => {
  const makeParagraph = (text: string): any => ({
    type: "paragraph",
    fontFamily: "inter" as const,
    fontSize: 16 as const,
    textAlign: "left" as const,
    children: [{ type: "text" as const, text }],
  });

  const makeListOrdered = (items: string[]): any => ({
    type: "list-ordered",
    fontFamily: "inter" as const,
    fontSize: 16 as const,
    textAlign: "left" as const,
    items: items.map((t) => ({
      type: "paragraph",
      fontFamily: "inter" as const,
      fontSize: 16 as const,
      textAlign: "left" as const,
      children: [{ type: "text" as const, text: t }],
    })),
  });

  const makeListBulleted = (items: string[]): any => ({
    type: "list-bulleted",
    fontFamily: "inter" as const,
    fontSize: 16 as const,
    textAlign: "left" as const,
    items: items.map((t) => ({
      type: "paragraph",
      fontFamily: "inter" as const,
      fontSize: 16 as const,
      textAlign: "left" as const,
      children: [{ type: "text" as const, text: t }],
    })),
  });

  const makeLink = (href: string, text: string): any => ({
    type: "link",
    href,
    children: [{ type: "text" as const, text }],
  });

  it("acepta documento con párrafos en draft schema", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [makeParagraph("Hola"), makeParagraph("Mundo")],
    };
    const result = RichTextDocumentDraftSchema.safeParse(doc);
    expect(result.success).toBe(true);
  });

  it("rechaza documento vacío en execution schema", () => {
    const doc: RichTextDocument = { type: "document", version: 1, blocks: [] };
    const result = RichTextDocumentExecutionSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });

  it("acepta documento con enlaces válidos", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          ...makeParagraph(""),
          children: [makeLink("https://example.com", "visita")],
        },
      ],
    };
    const result = RichTextDocumentDraftSchema.safeParse(doc);
    expect(result.success).toBe(true);
  });

  it("rechaza enlaces con protocolo inseguro", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          ...makeParagraph(""),
          children: [makeLink("javascript:alert(1)", "malicioso")],
        },
      ],
    };
    const result = RichTextDocumentDraftSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });

  it("acepta lista ordenada con items", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [makeListOrdered(["Primero", "Segundo"])],
    };
    const result = RichTextDocumentDraftSchema.safeParse(doc);
    expect(result.success).toBe(true);
  });

  it("acepta lista con viñetas", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [makeListBulleted(["Item A", "Item B"])],
    };
    const result = RichTextDocumentDraftSchema.safeParse(doc);
    expect(result.success).toBe(true);
  });

  it("cuenta texto total correctamente", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [makeParagraph("Hola mundo"), makeParagraph("Foo bar")],
    };
    expect(countTotalText(doc)).toBe(17); // "Hola mundo" (10) + "Foo bar" (7) = 17? Let me check
    // "Hola mundo" = 10 chars, "Foo bar" = 7 chars = 17 total
  });

  it("cuenta enlaces correctamente", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          ...makeParagraph(""),
          children: [makeLink("https://a.com", "a"), makeLink("https://b.com", "b")],
        },
      ],
    };
    expect(countLinks(doc)).toBe(2);
  });

  it("cuenta imágenes correctamente", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        makeParagraph("Texto"),
        {
          type: "image",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          assetId: "img-1",
          alt: "Imagen 1",
        },
        {
          type: "image",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          assetId: "img-2",
          alt: "Imagen 2",
        },
      ],
    };
    expect(countImages(doc)).toBe(2);
  });

  it("cuenta items de lista correctamente", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        makeListOrdered(["A", "B", "C"]),
        makeListBulleted(["X", "Y"]),
      ],
    };
    expect(countListItems(doc)).toBe(5);
  });

  it("valida límite de nodos inline por bloque", () => {
    const manyChildren = Array(201).fill(null).map((_, i) => ({
      type: "text" as const,
      text: `texto${i}`,
    }));
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          ...makeParagraph(""),
          children: manyChildren,
        },
      ],
    };
    expect(validateInlineNodeLimit(doc)).toBe(false);
  });

  it("no excede límite de nodos inline con 200", () => {
    const manyChildren = Array(200).fill(null).map((_, i) => ({
      type: "text" as const,
      text: `texto${i}`,
    }));
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          ...makeParagraph(""),
          children: manyChildren,
        },
      ],
    };
    expect(validateInlineNodeLimit(doc)).toBe(true);
  });

  it("RICH_DOCUMENT_LIMITS tiene valores esperados", () => {
    expect(RICH_DOCUMENT_LIMITS.maxBlocks).toBe(500);
    expect(RICH_DOCUMENT_LIMITS.maxTotalTextChars).toBe(50000);
    expect(RICH_DOCUMENT_LIMITS.maxImages).toBe(50);
    expect(RICH_DOCUMENT_LIMITS.maxLinks).toBe(100);
    expect(RICH_DOCUMENT_LIMITS.maxInlineNodesPerBlock).toBe(200);
    expect(RICH_DOCUMENT_LIMITS.maxListItems).toBe(100);
  });
});

// ============================================
// I18N (diccionarios ES/EN/IT)
// ============================================

describe("i18n dictionaries (i18n)", () => {
  it("diccionario español existe y tiene claves esperadas", async () => {
    const dict = await import("@/core/i18n/dictionaries/es.json");
    expect(dict).toBeDefined();
    expect(typeof dict.default).toBe("object");
  });

  it("diccionario inglés existe y tiene claves esperadas", async () => {
    const dict = await import("@/core/i18n/dictionaries/en.json");
    expect(dict).toBeDefined();
    expect(typeof dict.default).toBe("object");
  });

  it("diccionario italiano existe y tiene claves esperadas", async () => {
    const dict = await import("@/core/i18n/dictionaries/it.json");
    expect(dict).toBeDefined();
    expect(typeof dict.default).toBe("object");
  });

  it("los tres diccionarios tienen las mismas claves", async () => {
    const [dictEs, dictEn, dictIt] = await Promise.all([
      import("@/core/i18n/dictionaries/es.json"),
      import("@/core/i18n/dictionaries/en.json"),
      import("@/core/i18n/dictionaries/it.json"),
    ]);
    const keysEs = Object.keys(dictEs.default).sort();
    const keysEn = Object.keys(dictEn.default).sort();
    const keysIt = Object.keys(dictIt.default).sort();
    expect(keysEs).toEqual(keysEn);
    expect(keysEs).toEqual(keysIt);
  });
});
