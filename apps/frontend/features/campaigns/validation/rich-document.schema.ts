import { z } from "zod";

import type {
  RichTextBlock,
  RichTextDocument,
  RichTextFontFamily,
  RichTextFontSize,
  RichTextInline,
  RichTextInlineLink,
  RichTextInlineText,
  RichTextParagraphBlock,
} from "../types/rich-document.types";
import { RICH_DOCUMENT_LIMITS } from "../types/rich-document.types";

// ============================================
// 1. TIPOS PRIMITIVOS
// ============================================

// Siete tamaños exactos permitidos (zod v4: z.enum solo strings; usar number + refine)
export const RichTextFontSizeSchema = z
  .number()
  .int()
  .refine(
    (v) => [12, 14, 16, 18, 20, 24, 32].includes(v),
    { message: "Tamaño de fuente no permitido" }
  );

export const RichTextFontFamilySchema = z.enum([
  "inter", "roboto", "open-sans", "montserrat", "lato", "source-sans", "poppins",
]);

export const RichTextAlignSchema = z.enum(["left", "center", "right"]);

// ============================================
// 2. NODOS INLINE (imagen eliminada de inline)
// ============================================

export const RichTextInlineTextSchema = z.object({
  type: z.literal("text"),
  text: z.string().min(1).max(10000),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
}).strict();

export const RichTextInlineLinkSchema = z.object({
  type: z.literal("link"),
  href: z.string().refine(isSafeUrl, { message: "Solo URLs http/https permitidas" }),
  children: z.array(RichTextInlineTextSchema).min(1).max(50),
}).strict();

// Unión discriminada: inline NO puede ser image
export const RichTextInlineSchema = z.discriminatedUnion("type", [
  RichTextInlineTextSchema,
  RichTextInlineLinkSchema,
]);

// ============================================
// 3. BLOQUES DISCRIMINADOS
// ============================================

export const RichTextParagraphBlockSchema = z.object({
  type: z.literal("paragraph"),
  fontFamily: RichTextFontFamilySchema,
  fontSize: RichTextFontSizeSchema,
  textAlign: RichTextAlignSchema,
  children: z.array(RichTextInlineSchema).min(1).max(RICH_DOCUMENT_LIMITS.maxInlineNodesPerBlock),
}).strict();

export const RichTextHeadingBlockSchema = z.object({
  type: z.enum(["heading-1", "heading-2", "heading-3"]),
  fontFamily: RichTextFontFamilySchema,
  fontSize: RichTextFontSizeSchema,
  textAlign: RichTextAlignSchema,
  children: z.array(RichTextInlineSchema).min(1).max(RICH_DOCUMENT_LIMITS.maxInlineNodesPerBlock),
}).strict();

export const RichTextListOrderedBlockSchema = z.object({
  type: z.literal("list-ordered"),
  fontFamily: RichTextFontFamilySchema,
  fontSize: RichTextFontSizeSchema,
  textAlign: RichTextAlignSchema,
  items: z.array(RichTextParagraphBlockSchema).min(1).max(RICH_DOCUMENT_LIMITS.maxListItems),
}).strict();

export const RichTextListBulletedBlockSchema = z.object({
  type: z.literal("list-bulleted"),
  fontFamily: RichTextFontFamilySchema,
  fontSize: RichTextFontSizeSchema,
  textAlign: RichTextAlignSchema,
  items: z.array(RichTextParagraphBlockSchema).min(1).max(RICH_DOCUMENT_LIMITS.maxListItems),
}).strict();

export const RichTextImageBlockSchema = z.object({
  type: z.literal("image"),
  fontFamily: RichTextFontFamilySchema,
  fontSize: RichTextFontSizeSchema,
  textAlign: RichTextAlignSchema,
  assetId: z.string().min(1).max(255),
  alt: z.string().max(255).optional().default(""),
  width: z.number().int().positive().max(2000).optional(),
  height: z.number().int().positive().max(2000).optional(),
}).strict();

// Unión discriminada de bloques (imagen exclusivamente como bloque de nivel superior)
export const RichTextBlockSchema = z.discriminatedUnion("type", [
  RichTextParagraphBlockSchema,
  RichTextHeadingBlockSchema,
  RichTextListOrderedBlockSchema,
  RichTextListBulletedBlockSchema,
  RichTextImageBlockSchema,
]);

// ============================================
// 4. DOCUMENTO RAÍZ — VALIDACIÓN DE BORRADOR
// ============================================
// Permite documento vacío (estado inicial de edición)

export const RichTextDocumentDraftSchema = z.object({
  type: z.literal("document"),
  version: z.literal(1),
  blocks: z.array(RichTextBlockSchema).min(0).max(RICH_DOCUMENT_LIMITS.maxBlocks),
}).strict();

// ============================================
// 5. DOCUMENTO RAÍZ — VALIDACIÓN DE EJECUCIÓN
// ============================================
// Requiere contenido utilizable y límites agregados aplicados a todos los anidados

export const RichTextDocumentExecutionSchema = RichTextDocumentDraftSchema.refine(
  (doc) => doc.blocks.length > 0,
  { message: "Documento vacío no puede ejecutarse", path: ["blocks"] }
).refine(
  (doc) => countTotalText(doc as unknown as RichTextDocument) <= RICH_DOCUMENT_LIMITS.maxTotalTextChars,
  { message: `Máximo ${RICH_DOCUMENT_LIMITS.maxTotalTextChars} caracteres de texto total`, path: ["blocks"] }
).refine(
  (doc) => countImages(doc as unknown as RichTextDocument) <= RICH_DOCUMENT_LIMITS.maxImages,
  { message: `Máximo ${RICH_DOCUMENT_LIMITS.maxImages} imágenes por documento`, path: ["blocks"] }
).refine(
  (doc) => countLinks(doc as unknown as RichTextDocument) <= RICH_DOCUMENT_LIMITS.maxLinks,
  { message: `Máximo ${RICH_DOCUMENT_LIMITS.maxLinks} enlaces por documento`, path: ["blocks"] }
);

// ============================================
// 6. CONFIGURACIÓN DE NODO DE CAMPAÑA
// ============================================
// .passthrough() para no rechazar propiedades existentes de configuración actual
// richDocument es opcional. Los campos legacy mantienen su tipo string opcional.

export const FlowNodeConfigWithRichSchema = z.object({
  richDocument: RichTextDocumentDraftSchema.optional(),
  subject: z.string().optional(),
  body: z.string().optional(),
  message: z.string().optional(),
  content: z.string().optional(),
  // Campos existentes de configuración actual (imageAssetId, logoAssetId, etc.)
  // se mantienen mediante .passthrough()
}).passthrough();

// ============================================
// FUNCIONES DE VALIDACIÓN AGREGADA
// ============================================

// Validación de URL mediante parser real del navegador
export function isSafeUrl(href: string): boolean {
  try {
    const url = new URL(href);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// Contador de texto total (incluye texto normal, texto dentro de enlaces y texto dentro de listas)
function countInlineText(inlines: RichTextInline[]): number {
  return inlines.reduce((acc, inline) => {
    if (inline.type === "text") {
      return acc + inline.text.length;
    }
    if (inline.type === "link") {
      // Texto dentro de enlaces se cuenta
      return acc + countInlineText(inline.children);
    }
    return acc;
  }, 0);
}

function countBlockText(block: RichTextBlock): number {
  switch (block.type) {
    case "paragraph":
    case "heading-1":
    case "heading-2":
    case "heading-3":
      return countInlineText(block.children);
    case "list-ordered":
    case "list-bulleted":
      // Texto dentro de listas (items anidados)
      return block.items.reduce((acc: number, item: RichTextParagraphBlock) => acc + countInlineText(item.children), 0);
    case "image":
      return block.alt.length; // alt se cuenta como texto
    default:
      return 0;
  }
}

export function countTotalText(doc: RichTextDocument): number {
  return doc.blocks.reduce((acc: number, block: RichTextBlock) => acc + countBlockText(block), 0);
}

// Contador de imágenes (aplica a todos los niveles)
export function countImages(doc: RichTextDocument): number {
  return doc.blocks.filter((b) => b.type === "image").length;
}

// Contador de enlaces (aplica a todos los niveles, incluyendo dentro de listas)
function countLinksInInlines(inlines: RichTextInline[]): number {
  return inlines.reduce((acc: number, inline: RichTextInline) => {
    if (inline.type === "link") {
      return acc + 1 + countLinksInInlines(inline.children);
    }
    return acc;
  }, 0);
}

export function countLinksInBlock(block: RichTextBlock): number {
  switch (block.type) {
    case "paragraph":
    case "heading-1":
    case "heading-2":
    case "heading-3":
      return countLinksInInlines(block.children);
    case "list-ordered":
    case "list-bulleted":
      // Recorre TODOS los párrafos de TODOS los items de la lista
      return block.items.reduce((acc: number, item: RichTextParagraphBlock) => acc + countLinksInInlines(item.children), 0);
    case "image":
      return 0;
    default:
      return 0;
  }
}

export function countLinks(doc: RichTextDocument): number {
  return doc.blocks.reduce((acc: number, block: RichTextBlock) => acc + countLinksInBlock(block), 0);
}

// Contador de nodos inline por bloque (límite 200 por bloque)
export function countInlineNodesInBlock(block: RichTextBlock): number {
  switch (block.type) {
    case "paragraph":
    case "heading-1":
    case "heading-2":
    case "heading-3":
      return block.children.length;
    case "list-ordered":
    case "list-bulleted":
      // Cada párrafo de lista tiene su propio límite de 200 nodos inline
      return Math.max(...block.items.map((item) => item.children.length), 0);
    case "image":
      return 0;
    default:
      return 0;
  }
}

// Verifica que NINGÚN párrafo (normal ni de lista) exceda 200 nodos inline
export function validateInlineNodeLimit(doc: RichTextDocument): boolean {
  for (const block of doc.blocks) {
    if (countInlineNodesInBlock(block) > RICH_DOCUMENT_LIMITS.maxInlineNodesPerBlock) {
      return false;
    }
  }
  return true;
}

// Contador de elementos de lista
export function countListItems(doc: RichTextDocument): number {
  return doc.blocks.reduce((acc: number, block: RichTextBlock) => {
    if (block.type === "list-ordered" || block.type === "list-bulleted") {
      return acc + block.items.length;
    }
    return acc;
  }, 0);
}

// ============================================
// ESCAPE DE TEXTO Y ATRIBUTOS HTML
// ============================================

export function escapeHtmlText(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function escapeHtmlAttribute(attr: string): string {
  return attr
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// ============================================
// ESCAPE DE CARACTERES ESPECIALES WHATSAPP
// ============================================

// WhatsApp usa *, _, ~ para formato. Estos caracteres en texto plano deben escaparse.
// IMPORTANTE: Esta función escapa literales de usuario. Los marcadores de formato
// generados por el adaptador (*, _, ~) NO deben escaparse.
export function escapeWhatsAppLiterals(text: string): string {
  return text
    .replaceAll("\\", "\\\\")   // escape de backslash primero
    .replaceAll("*", "\\*")     // escape de negrita
    .replaceAll("_", "\\_")     // escape de cursiva
    .replaceAll("~", "\\~");    // escape de tachado
}
