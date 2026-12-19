import { describe, it, expect } from "vitest";
import {
  generateSafeHtml,
  generatePlainText,
  adaptEmail,
} from "@/features/campaigns/adapters/html-generator";
import type { RichTextDocument } from "@/features/campaigns/types/rich-document.types";
import {
  escapeHtmlText,
  escapeHtmlAttribute,
} from "@/features/campaigns/validation/rich-document.schema";

function makeParagraph(text: string): any {
  return {
    type: "paragraph",
    fontFamily: "inter" as const,
    fontSize: 16 as const,
    textAlign: "left" as const,
    children: [{ type: "text" as const, text }],
  };
}

function makeDocument(blocks: any[]): RichTextDocument {
  return { type: "document", version: 1, blocks };
}

const resolveAssetUrl = (_assetId: string, _workspaceId: string) => null;
const workspaceId = "ws-1";

// ============================================
// ESCAPE HTML (B-02) - funciones en schema, no en html-generator
// ============================================

describe("escapeHtmlText (B-02)", () => {
  it("escapa caracteres especiales HTML", () => {
    expect(escapeHtmlText("&<>'\"")).toBe("&amp;&lt;&gt;&#39;&quot;");
  });

  it("no altera texto normal", () => {
    expect(escapeHtmlText("Hola mundo")).toBe("Hola mundo");
  });
});

describe("escapeHtmlAttribute (B-02)", () => {
  it("escapa comillas dobles y especiales", () => {
    expect(escapeHtmlAttribute('https://example.com?q="test"')).toBe(
      "https://example.com?q=&quot;test&quot;",
    );
  });
});

// ============================================
// GENERATE SAFE HTML (H-02)
// ============================================

describe("generateSafeHtml (H-02)", () => {
  it("genera HTML para párrafo simple", () => {
    const doc = makeDocument([makeParagraph("Hola mundo")]);
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.errors).toEqual([]);
    expect(result.html).toContain("Hola mundo");
    expect(result.html).toContain('<p ');
    expect(result.warnings).toEqual([]);
  });

  it("aplica negrita como strong", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [{ type: "text", text: "texto ", bold: true }],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain("<strong");
    expect(result.html).toContain("texto ");
  });

  it("aplica cursiva como em", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [{ type: "text", text: "texto ", italic: true }],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain("<em");
    expect(result.html).toContain("texto ");
  });

  it("aplica subrayado como u", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [{ type: "text", text: "texto ", underline: true }],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain("<u");
    expect(result.html).toContain("texto ");
  });

  it("aplica negrita y cursiva combinadas", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [{ type: "text", text: "texto ", bold: true, italic: true }],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain("<strong");
    expect(result.html).toContain("<em");
    expect(result.html).toContain("texto ");
  });

  it("aplica los tres formatos combinados", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [{ type: "text", text: "texto ", bold: true, italic: true, underline: true }],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain("<strong");
    expect(result.html).toContain("<em");
    expect(result.html).toContain("<u");
    expect(result.html).toContain("texto ");
  });

  it("genera enlace seguro con http/https", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [
            {
              type: "link",
              href: "https://example.com",
              children: [{ type: "text", text: "visita" }],
            },
          ],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain('href="https://example.com"');
    expect(result.html).toContain('target="_blank"');
    expect(result.html).toContain('rel="noopener noreferrer"');
    expect(result.html).toContain("visita");
  });

  it("rechaza enlace con protocolo inseguro en validación de esquema", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [
            {
              type: "link",
              href: "javascript:alert(1)",
              children: [{ type: "text", text: "malicioso" }],
            },
          ],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    // DEFECTO: richLinkUnsafe es código muerto — el esquema rechaza primero
    // con document_invalid, nunca se llega a generateInline
    expect(result.errors).toContain("document_invalid");
    expect(result.html).toBe("");
  });

  it("genera lista ordenada", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "list-ordered",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          items: [
            {
              type: "paragraph",
              fontFamily: "inter",
              fontSize: 16,
              textAlign: "left",
              children: [{ type: "text", text: "Ítem 1" }],
            },
            {
              type: "paragraph",
              fontFamily: "inter",
              fontSize: 16,
              textAlign: "left",
              children: [{ type: "text", text: "Ítem 2" }],
            },
          ],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain("<ol");
    expect(result.html).toContain("<li>");
    expect(result.html).toContain("Ítem 1");
    expect(result.html).toContain("Ítem 2");
  });

  it("genera lista con viñetas", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "list-bulleted",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          items: [
            {
              type: "paragraph",
              fontFamily: "inter",
              fontSize: 16,
              textAlign: "left",
              children: [{ type: "text", text: "Viñeta 1" }],
            },
          ],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain("<ul");
    expect(result.html).toContain("<li>");
    expect(result.html).toContain("Viñeta 1");
  });

  it("retorna fatal para documento vacío (document_invalid del esquema)", () => {
    const doc: RichTextDocument = { type: "document", version: 1, blocks: [] };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    // DEFECTO: document_empty es código muerto — el esquema rechaza primero
    expect(result.errors).toContain("document_invalid");
    expect(result.html).toBe("");
  });

  it("advertencia cuando imagen no disponible", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "image",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          assetId: "img-123",
          alt: "Mi imagen",
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.warnings).toContain("asset_not_available");
    expect(result.html).toContain("[Imagen no disponible: Mi imagen]");
  });

  it("genera imagen con URL resuelta", () => {
    const resolveWithUrl = (_id: string, _ws: string) => "https://cdn.example.com/img.png";
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "image",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          assetId: "img-123",
          alt: "Mi imagen",
          width: 100,
          height: 200,
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveWithUrl, workspaceId);
    expect(result.warnings).toEqual([]);
    expect(result.html).toContain('src="https://cdn.example.com/img.png"');
    expect(result.html).toContain("alt=\"Mi imagen\"");
    expect(result.html).toContain("width=\"100\"");
    expect(result.html).toContain("height=\"200\"");
  });

  it("escapa texto con caracteres especiales", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [
            { type: "text", text: "& < > ' \"" },
          ],
        },
      ],
    };
    const result = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
    expect(result.html).toContain("&amp; &lt; &gt; &#39; &quot;");
  });
});

// ============================================
// ADAPT EMAIL (H-02)
// ============================================

describe("adaptEmail (H-02)", () => {
  it("retorna kind 'ok' para documento válido", () => {
    const doc = makeDocument([makeParagraph("Texto válido")]);
    const result = adaptEmail(doc, resolveAssetUrl, workspaceId);
    expect(result.kind).toBe("ok");
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.html).toContain("Texto válido");
  });

  it("retorna kind 'partial' cuando hay advertencias (imagen no disponible)", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "image",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          assetId: "img-missing",
          alt: "Imagen faltante",
        },
      ],
    };
    const result = adaptEmail(doc, resolveAssetUrl, workspaceId);
    expect(result.kind).toBe("partial");
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.errors).toEqual([]);
  });

  it("retorna kind 'fatal' para documento vacío", () => {
    const doc: RichTextDocument = { type: "document", version: 1, blocks: [] };
    const result = adaptEmail(doc, resolveAssetUrl, workspaceId);
    expect(result.kind).toBe("fatal");
    expect(result.html).toBe("");
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("partial no puede confundirse con ok solo por errors vacíos", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "image",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          assetId: "img-missing",
          alt: "Faltante",
        },
      ],
    };
    const result = adaptEmail(doc, resolveAssetUrl, workspaceId);
    expect(result.errors).toEqual([]);
    expect(result.kind).not.toBe("ok");
    expect(result.kind).toBe("partial");
  });

  it("fatal no proporciona HTML utilizable", () => {
    const doc: RichTextDocument = { type: "document", version: 1, blocks: [] };
    const result = adaptEmail(doc, resolveAssetUrl, workspaceId);
    expect(result.kind).toBe("fatal");
    expect(result.html).toBe("");
    expect(result.plainText).toBe("");
  });
});

// ============================================
// GENERATE PLAIN TEXT (B-02)
// ============================================

describe("generatePlainText (B-02)", () => {
  it("genera texto plano de documento", () => {
    const doc = makeDocument([
      makeParagraph("Primera"),
      makeParagraph("Segunda"),
    ]);
    const text = generatePlainText(doc);
    expect(text).toBe("Primera\n\nSegunda");
  });

  it("genera texto plano de enlace con URL", () => {
    const doc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [
            {
              type: "link",
              href: "https://example.com",
              children: [{ type: "text", text: "link" }],
            },
          ],
        },
      ],
    };
    const text = generatePlainText(doc);
    expect(text).toBe("link(https://example.com)");
  });
});
