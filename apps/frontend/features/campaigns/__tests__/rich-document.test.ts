import {
  RichTextDocumentDraftSchema,
  RichTextDocumentExecutionSchema,
  countTotalText,
  countImages,
  countLinks,
  countInlineNodesInBlock,
  validateInlineNodeLimit,
  countListItems,
  isSafeUrl,
  escapeHtmlText,
  escapeHtmlAttribute,
  escapeWhatsAppLiterals,
} from "@/features/campaigns/validation/rich-document.schema";
import type {
  RichTextBlock,
  RichTextDocument,
  RichTextFontSize,
  RichTextInlineLink,
  RichTextInlineText,
  RichTextParagraphBlock,
} from "@/features/campaigns/types/rich-document.types";

function text(t: string): RichTextInlineText { return { type: "text", text: t }; }
function link(href: string, t: string): RichTextInlineLink { return { type: "link", href, children: [text(t)] }; }
function para(t: string = "Test", fs: RichTextFontSize = 16): RichTextParagraphBlock {
  return { type: "paragraph", fontFamily: "inter", fontSize: fs, textAlign: "left", children: [text(t)] };
}

function doc(blocks: any[]): RichTextDocument {
  return { type: "document", version: 1, blocks };
}

// ============================================
// ESQUEMA BORRADOR
// ============================================

describe("RichTextDocumentDraftSchema", () => {
  test("acepta documento vacío", () => {
    expect(RichTextDocumentDraftSchema.safeParse(doc([])).success).toBe(true);
  });

  test("acepta documento con bloques válidos", () => {
    expect(RichTextDocumentDraftSchema.safeParse(doc([para()])).success).toBe(true);
  });

  test("rechaza propiedades desconocidas en nivel raíz", () => {
    const d: any = doc([para()]);
    d.unknownProp = "test";
    expect(RichTextDocumentDraftSchema.safeParse(d).success).toBe(false);
  });

  test("rechaza versión distinta a 1", () => {
    expect(RichTextDocumentDraftSchema.safeParse({ type: "document", version: 2, blocks: [] }).success).toBe(false);
  });

  test("rechaza type distinto a document", () => {
    expect(RichTextDocumentDraftSchema.safeParse({ type: "invalid", version: 1, blocks: [] }).success).toBe(false);
  });
});

// ============================================
// ESQUEMA EJECUCIÓN
// ============================================

describe("RichTextDocumentExecutionSchema", () => {
  test("rechaza documento vacío", () => {
    const r = RichTextDocumentExecutionSchema.safeParse(doc([]));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("Documento vacío");
  });

  test("acepta documento con un bloque", () => {
    expect(RichTextDocumentExecutionSchema.safeParse(doc([para()])).success).toBe(true);
  });
});

// ============================================
// LÍMITES AGREGADOS
// ============================================

describe("Límites agregados", () => {
  test("acepta exactamente 500 bloques", () => {
    const blocks = Array.from({ length: 500 }, () => para());
    expect(RichTextDocumentExecutionSchema.safeParse(doc(blocks)).success).toBe(true);
  });

  test("rechaza 501 bloques", () => {
    const blocks = Array.from({ length: 501 }, () => para());
    const r = RichTextDocumentExecutionSchema.safeParse(doc(blocks));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("500 bloques");
  });

  test("acepta exactamente 50.000 caracteres", () => {
    const t = "a".repeat(50000);
    const d = doc([{ type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children: [text(t)] }]);
    expect(RichTextDocumentExecutionSchema.safeParse(d).success).toBe(true);
  });

  test("rechaza 50.001 caracteres", () => {
    const t = "a".repeat(50001);
    const d = doc([{ type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children: [text(t)] }]);
    const r = RichTextDocumentExecutionSchema.safeParse(d);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("50.000");
  });

  test("acepta exactamente 50 imágenes", () => {
    const blocks = Array.from({ length: 50 }, (_, i) => ({
      type: "image", fontFamily: "inter", fontSize: 14, textAlign: "left", assetId: `img_${i}`, alt: `Img ${i}`,
    }));
    expect(RichTextDocumentExecutionSchema.safeParse(doc(blocks)).success).toBe(true);
  });

  test("rechaza 51 imágenes", () => {
    const blocks = Array.from({ length: 51 }, (_, i) => ({
      type: "image", fontFamily: "inter", fontSize: 14, textAlign: "left", assetId: `img_${i}`, alt: `Img ${i}`,
    }));
    const r = RichTextDocumentExecutionSchema.safeParse(doc(blocks));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("50 imágenes");
  });

  test("acepta 100 enlaces distribuidos entre párrafos y listas", () => {
    const paras = Array.from({ length: 50 }, () => ({
      type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children: [link("https://example.com", "Link")],
    }));
    const list = {
      type: "list-bulleted", fontFamily: "inter", fontSize: 14, textAlign: "left",
      items: Array.from({ length: 50 }, () => ({
        type: "paragraph", fontFamily: "inter", fontSize: 14, textAlign: "left", children: [link("https://example.com", "Link")],
      })),
    };
    expect(RichTextDocumentExecutionSchema.safeParse(doc([...paras, list])).success).toBe(true);
  });

  test("rechaza 101 enlaces", () => {
    const paras = Array.from({ length: 50 }, () => ({
      type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children: [link("https://example.com", "Link")],
    }));
    const list = {
      type: "list-bulleted", fontFamily: "inter", fontSize: 14, textAlign: "left",
      items: Array.from({ length: 51 }, () => ({
        type: "paragraph", fontFamily: "inter", fontSize: 14, textAlign: "left", children: [link("https://example.com", "Link")],
      })),
    };
    const r = RichTextDocumentExecutionSchema.safeParse(doc([...paras, list]));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("100 enlaces");
  });

  test("acepta 200 nodos inline por párrafo", () => {
    const children = Array.from({ length: 200 }, (_, i) => text(`w${i}`));
    const d = doc([{ type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children }]);
    expect(RichTextDocumentExecutionSchema.safeParse(d).success).toBe(true);
  });

  test("rechaza 201 nodos inline por párrafo", () => {
    const children = Array.from({ length: 201 }, (_, i) => text(`w${i}`));
    const d = doc([{ type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children }]);
    const r = RichTextDocumentExecutionSchema.safeParse(d);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("200 elementos");
  });

  test("acepta 100 elementos de lista", () => {
    const list = {
      type: "list-ordered", fontFamily: "inter", fontSize: 14, textAlign: "left",
      items: Array.from({ length: 100 }, (_, i) => ({
        type: "paragraph", fontFamily: "inter", fontSize: 14, textAlign: "left", children: [text(`Item ${i}`)],
      })),
    };
    expect(RichTextDocumentExecutionSchema.safeParse(doc([list])).success).toBe(true);
  });

  test("rechaza 101 elementos de lista", () => {
    const list = {
      type: "list-ordered", fontFamily: "inter", fontSize: 14, textAlign: "left",
      items: Array.from({ length: 101 }, (_, i) => ({
        type: "paragraph", fontFamily: "inter", fontSize: 14, textAlign: "left", children: [text(`Item ${i}`)],
      })),
    };
    const r = RichTextDocumentExecutionSchema.safeParse(doc([list]));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("100 elementos");
  });
});

// ============================================
// TAMAÑOS DE FUENTE
// ============================================

describe("Tamaños de fuente", () => {
  const valid = [12, 14, 16, 18, 20, 24, 32];
  const invalid = [10, 11, 13, 15, 17, 19, 21, 23, 25, 30, 40, 100];

  test.each(valid)("acepta tamaño %d", (size) => {
    const d = doc([{ type: "paragraph", fontFamily: "inter", fontSize: size, textAlign: "left", children: [text("Test")] }]);
    expect(RichTextDocumentExecutionSchema.safeParse(d).success).toBe(true);
  });

  test.each(invalid)("rechaza tamaño %d", (size) => {
    const d = doc([{ type: "paragraph", fontFamily: "inter", fontSize: size, textAlign: "left", children: [text("Test")] }]);
    expect(RichTextDocumentExecutionSchema.safeParse(d).success).toBe(false);
  });
});

// ============================================
// URLS
// ============================================

describe("URLs", () => {
  test.each(["http://example.com", "https://example.com"])("acepta %s", (u) => {
    expect(isSafeUrl(u)).toBe(true);
  });

  test.each(["javascript:alert(1)", "data:text/html,<script>", "ftp://example.com", "mailto:test@test.com", "not-a-url", ""])("rechaza %s", (u) => {
    expect(isSafeUrl(u)).toBe(false);
  });
});

// ============================================
// CONTADORES
// ============================================

describe("Contadores", () => {
  test("countTotalText incluye texto en enlaces", () => {
    const d = doc([{
      type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left",
      children: [text("Hola "), link("https://example.com", "mundo")],
    }]);
    expect(countTotalText(d)).toBe(10);
  });

  test("countTotalText incluye texto en listas", () => {
    const d = doc([{
      type: "list-bulleted", fontFamily: "inter", fontSize: 14, textAlign: "left",
      items: [
        { type: "paragraph", fontFamily: "inter", fontSize: 14, textAlign: "left", children: [text("Item uno")] },
        { type: "paragraph", fontFamily: "inter", fontSize: 14, textAlign: "left", children: [text("Item dos")] },
      ],
    }]);
    expect(countTotalText(d)).toBe(16);
  });

  test("countLinks cuenta enlaces en párrafos y listas", () => {
    const d = doc([
      { type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children: [link("https://a.com", "A")] },
      {
        type: "list-bulleted", fontFamily: "inter", fontSize: 14, textAlign: "left",
        items: [{ type: "paragraph", fontFamily: "inter", fontSize: 14, textAlign: "left", children: [link("https://b.com", "B")] }],
      },
    ]);
    expect(countLinks(d)).toBe(2);
  });

  test("countImages cuenta imágenes", () => {
    const d = doc([
      { type: "image", fontFamily: "inter", fontSize: 14, textAlign: "left", assetId: "img_1", alt: "Img 1" },
      { type: "image", fontFamily: "inter", fontSize: 14, textAlign: "left", assetId: "img_2", alt: "Img 2" },
    ]);
    expect(countImages(d)).toBe(2);
  });

  test("countInlineNodesInBlock aplica límite de 200", () => {
    const b: RichTextBlock = { type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children: Array.from({ length: 200 }, (_, i) => text(`w${i}`)) };
    expect(countInlineNodesInBlock(b)).toBe(200);
    expect(validateInlineNodeLimit(doc([b]))).toBe(true);

    const b201: RichTextBlock = { type: "paragraph", fontFamily: "inter", fontSize: 16, textAlign: "left", children: Array.from({ length: 201 }, (_, i) => text(`w${i}`)) };
    expect(countInlineNodesInBlock(b201)).toBe(201);
    expect(validateInlineNodeLimit(doc([b201]))).toBe(false);
  });

  test("countListItems cuenta elementos de lista", () => {
    const d = doc([{
      type: "list-ordered", fontFamily: "inter", fontSize: 14, textAlign: "left",
      items: Array.from({ length: 5 }, (_, i) => ({ type: "paragraph", fontFamily: "inter", fontSize: 14, textAlign: "left", children: [text(`Item ${i}`)] })),
    }]);
    expect(countListItems(d)).toBe(5);
  });
});

// ============================================
// ESCAPE HTML
// ============================================

describe("Escape HTML", () => {
  test("escapeHtmlText escapa especiales", () => {
    expect(escapeHtmlText('<script>alert("xss")</script>')).toBe("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
  });

  test("escapeHtmlAttribute escapa atributos", () => {
    expect(escapeHtmlAttribute('"onclick="alert(1)')).toBe("&quot;onclick=&quot;alert(1)");
  });
});

// ============================================
// ESCAPE WHATSAPP
// ============================================

describe("Escape WhatsApp", () => {
  test("escapa caracteres especiales", () => {
    expect(escapeWhatsAppLiterals("10*5")).toBe("10\\*5");
    expect(escapeWhatsAppLiterals("fecha_hora")).toBe("fecha\\_hora");
    expect(escapeWhatsAppLiterals("10~20")).toBe("10\\~20");
    expect(escapeWhatsAppLiterals("ruta\\archivo")).toBe("ruta\\\\archivo");
  });
});
