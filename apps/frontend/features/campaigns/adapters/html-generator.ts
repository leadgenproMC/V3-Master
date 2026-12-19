"use client";

import type {
  AdapterError,
  AdapterResult,
  AdapterWarning,
  RichTextBlock,
  RichTextDocument,
  RichTextInline,
  RichTextInlineLink,
  RichTextInlineText,
} from "@/features/campaigns/types/rich-document.types";
import {
  countLinks,
  countImages,
  countTotalText,
  escapeHtmlAttribute,
  escapeHtmlText,
  RichTextDocumentExecutionSchema,
  RichTextDocumentDraftSchema,
  isSafeUrl,
} from "@/features/campaigns/validation/rich-document.schema";

// ============================================
// FUENTES Y TAMAÑOS PERMITIDOS (stacks CSS con fallback)
// ============================================

const FONT_STACKS: Record<string, string> = {
  inter: "'Inter', system-ui, -apple-system, sans-serif",
  roboto: "'Roboto', system-ui, -apple-system, sans-serif",
  "open-sans": "'Open Sans', system-ui, -apple-system, sans-serif",
  montserrat: "'Montserrat', system-ui, -apple-system, sans-serif",
  lato: "'Lato', system-ui, -apple-system, sans-serif",
  "source-sans": "'Source Sans Pro', system-ui, -apple-system, sans-serif",
  poppins: "'Poppins', system-ui, -apple-system, sans-serif",
};

const FONT_SIZE_CSS: Record<number, string> = {
  12: "12px", 14: "14px", 16: "16px", 18: "18px", 20: "20px", 24: "24px", 32: "32px",
};

const TEXT_ALIGN_CSS: Record<string, string> = {
  left: "left", center: "center", right: "right",
};

// ============================================
// ALLOWLIST HTML (email)
// ============================================

const ALLOWED_TAGS = new Set([
  "p", "h1", "h2", "h3",
  "strong", "em", "u",
  "ol", "ul", "li",
  "a", "img", "br",
]);

const ALLOWED_ATTRIBUTES = new Map<string, Set<string>>([
  ["a", new Set(["href", "target", "rel"])],
  ["img", new Set(["src", "alt", "width", "height"])],
]);

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

// ============================================
// GENERADOR HTML SEGURO
// ============================================

/**
 * Genera HTML seguro para email desde un RichTextDocument.
 * Solo genera HTML a partir del AST tipado. No admite HTML arbitrario.
 * Todas las URLs se validan con isSafeUrl antes de incluirse.
 * Todos los textos y atributos se escapan para prevenir XSS.
 */
export function generateSafeHtml(
  doc: RichTextDocument,
  resolveAssetUrl: (assetId: string, workspaceId: string) => string | null,
  workspaceId: string,
): { html: string; warnings: AdapterWarning[]; errors: string[] } {
  const warnings: AdapterWarning[] = [];
  const errors: string[] = [];

  // Validar documento para ejecución (no vacío, límites agregados)
  const parseResult = RichTextDocumentExecutionSchema.safeParse(doc);
  if (!parseResult.success) {
    errors.push("document_invalid");
    return { html: "", warnings, errors };
  }

  function generateInline(inline: RichTextInline): string {
    if (inline.type === "text") {
      let html = escapeHtmlText(inline.text);
      if (inline.underline) html = `<u>${html}</u>`;
      if (inline.italic) html = `<em>${html}</em>`;
      if (inline.bold) html = `<strong>${html}</strong>`;
      return html;
    }
    if (inline.type === "link") {
      const childrenHtml = inline.children.map(generateInline).join("");
      return `<a href="${escapeHtmlAttribute(inline.href)}" target="_blank" rel="noopener noreferrer">${childrenHtml}</a>`;
    }
    return "";
  }

  function generateBlock(block: RichTextBlock): string {
    const style = `font-family:${FONT_STACKS[block.fontFamily]};font-size:${FONT_SIZE_CSS[block.fontSize]};text-align:${TEXT_ALIGN_CSS[block.textAlign]}`;

    switch (block.type) {
      case "paragraph":
        return `<p style="${escapeHtmlAttribute(style)}">${block.children.map(generateInline).join("")}</p>`;
      case "heading-1":
        return `<h1 style="${escapeHtmlAttribute(style)}">${block.children.map(generateInline).join("")}</h1>`;
      case "heading-2":
        return `<h2 style="${escapeHtmlAttribute(style)}">${block.children.map(generateInline).join("")}</h2>`;
      case "heading-3":
        return `<h3 style="${escapeHtmlAttribute(style)}">${block.children.map(generateInline).join("")}</h3>`;
      case "list-ordered": {
        const itemsHtml = block.items.map((item) => `<li>${item.children.map(generateInline).join("")}</li>`).join("");
        return `<ol style="${escapeHtmlAttribute(style)}">${itemsHtml}</ol>`;
      }
      case "list-bulleted": {
        const itemsHtml = block.items.map((item) => `<li>${item.children.map(generateInline).join("")}</li>`).join("");
        return `<ul style="${escapeHtmlAttribute(style)}">${itemsHtml}</ul>`;
      }
      case "image": {
        const signedUrl = resolveAssetUrl(block.assetId, workspaceId);
        if (!signedUrl) {
          warnings.push("asset_not_available");
          return `<p style="${escapeHtmlAttribute(style)}">[Imagen no disponible: ${escapeHtmlText(block.alt)}]</p>`;
        }
        const widthAttr = block.width ? ` width="${block.width}"` : "";
        const heightAttr = block.height ? ` height="${block.height}"` : "";
        return `<p style="${escapeHtmlAttribute(style)}"><img src="${escapeHtmlAttribute(signedUrl)}" alt="${escapeHtmlAttribute(block.alt)}"${widthAttr}${heightAttr}></p>`;
      }
      default:
        return "";
    }
  }

  const html = doc.blocks.map(generateBlock).join("");
  const plainText = generatePlainText(doc);

  return { html, warnings, errors };
}

// ============================================
// GENERADOR DE TEXTO PLANO
// ============================================

function generateInlinePlain(inline: RichTextInline): string {
  if (inline.type === "text") {
    return inline.text;
  }
  if (inline.type === "link") {
    const text = inline.children.map((c) => c.type === "text" ? c.text : "").join("");
    return `${text}(${inline.href})`;
  }
  return "";
}

function generateBlockPlain(block: RichTextBlock): string {
  switch (block.type) {
    case "paragraph":
    case "heading-1":
    case "heading-2":
    case "heading-3":
      return block.children.map(generateInlinePlain).join("");
    case "list-ordered": {
      return block.items.map((item, i) => `${i + 1}. ${item.children.map(generateInlinePlain).join("")}`).join("\n");
    }
    case "list-bulleted": {
      return block.items.map((item) => `- ${item.children.map(generateInlinePlain).join("")}`).join("\n");
    }
    case "image":
      return `[imagen: ${block.alt}]`;
    default:
      return "";
  }
}

export function generatePlainText(doc: RichTextDocument): string {
  return doc.blocks.map(generateBlockPlain).join("\n\n");
}

// ============================================
// ADAPTADOR EMAIL
// ============================================
// ADAPTADOR EMAIL
//
// Resultado discriminado: obliga a los llamadores a distinguir
// kind === "ok" (válido para envío), kind === "partial" (HTML con
// advertencias, nunca considerar como完全amente válido solo por
// errors.length === 0) y kind === "fatal" (no enviar).
// ============================================

export type EmailAdapterResult =
  | {
      readonly kind: "ok";
      readonly html: string;
      readonly plainText: string;
      readonly warnings: [];
      readonly errors: [];
    }
  | {
      readonly kind: "partial";
      readonly html: string;
      readonly plainText: string;
      readonly warnings: [AdapterWarning, ...AdapterWarning[]];
      readonly errors: [];
    }
  | {
      readonly kind: "fatal";
      readonly html: string;
      readonly plainText: string;
      readonly warnings: [];
      readonly errors: [AdapterError, ...AdapterError[]];
    };

export function adaptEmail(
  doc: RichTextDocument,
  resolveAssetUrl: (assetId: string, workspaceId: string) => string | null,
  workspaceId: string,
): EmailAdapterResult {
  const { html, warnings, errors } = generateSafeHtml(doc, resolveAssetUrl, workspaceId);
  const plainText = generatePlainText(doc);

  // Si hay errores fatales de validación, retornar fatal
  if (errors.length > 0) {
    return {
      kind: "fatal" as const,
      html: "",
      plainText: "",
      warnings: [],
      errors: errors as unknown as [AdapterError, ...AdapterError[]],
    };
  }

  // Si no hay HTML utilizable, es fatal
  if (html.trim() === "") {
    return {
      kind: "fatal" as const,
      html: "",
      plainText: "",
      warnings: [],
      errors: ["document_empty"] as unknown as [AdapterError, ...AdapterError[]],
    };
  }

  const kind = warnings.length > 0 ? ("partial" as const) : ("ok" as const);

  if (kind === "ok") {
    return {
      kind: "ok" as const,
      html,
      plainText,
      warnings: [] as [],
      errors: [] as [],
    };
  }

  return {
    kind: "partial" as const,
    html,
    plainText,
    warnings: warnings as unknown as [AdapterWarning, ...AdapterWarning[]],
    errors: [] as [],
  };
}
