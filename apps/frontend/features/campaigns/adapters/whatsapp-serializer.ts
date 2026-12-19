"use client";

import type {
  AdapterWarning,
  RichTextBlock,
  RichTextDocument,
  RichTextInline,
} from "@/features/campaigns/types/rich-document.types";
import {
  countTotalText,
  RichTextDocumentExecutionSchema,
  escapeHtmlText,
  escapeWhatsAppLiterals,
} from "@/features/campaigns/validation/rich-document.schema";

// ============================================
// ADAPTADOR WHATSAPP
// ============================================

// WhatsApp usa * para negrita, _ para cursiva, ~ para tachado.
// Estos marcadores son generados por el adaptador, no por el usuario.
// El texto literal del usuario debe escaparse antes de insertar estos marcadores.

/**
 * Genera texto nativo para WhatsApp desde un RichTextDocument.
 * - Negrita: *texto*
 * - Cursiva: _texto_
 * - Subrayado: no soportado en WhatsApp (se ignora el formato)
 * - Encabezados: texto con * alrededor (simula énfasis)
 * - Enlaces: texto seguido de URL entre paréntesis
 * - Listas: 1. o - seguido del texto
 * - Imágenes: no soportadas (se omiten, advertencia richImageNotSupported)
 */
export function adaptWhatsApp(
  doc: RichTextDocument,
): { content: string; plainText: string; warnings: AdapterWarning[] } {
  const warnings: AdapterWarning[] = [];

  // Validar documento para ejecución
  const parseResult = RichTextDocumentExecutionSchema.safeParse(doc);
  if (!parseResult.success) {
    return {
      content: "",
      plainText: "",
      warnings: [],
    };
  }

  function generateInline(inline: RichTextInline): string {
    if (inline.type === "text") {
      // Escapar caracteres especiales de WhatsApp en el texto literal
      return escapeWhatsAppLiterals(inline.text);
    }
    if (inline.type === "link") {
      const text = inline.children.map((c) => c.type === "text" ? c.text : "").join("");
      const escapedText = escapeWhatsAppLiterals(text);
      return `${escapedText}(${inline.href})`;
    }
    return "";
  }

  function generateBlock(block: RichTextBlock): string {
    switch (block.type) {
      case "paragraph":
        return block.children.map(generateInline).join("");
      case "heading-1":
      case "heading-2":
      case "heading-3":
        // WhatsApp no tiene encabezados, usar * alrededor para énfasis
        return `*${block.children.map(generateInline).join("")}*`;
      case "list-ordered": {
        return block.items.map((item, i) =>
          `${i + 1}. ${item.children.map(generateInline).join("")}`
        ).join("\n");
      }
      case "list-bulleted": {
        return block.items.map((item) =>
          `- ${item.children.map(generateInline).join("")}`
        ).join("\n");
      }
      case "image":
        // WhatsApp no soporta imágenes embebidas en texto
        warnings.push("richImageNotSupported");
        return `[imagen: ${block.alt}]`;
      default:
        return "";
    }
  }

  const content = doc.blocks.map(generateBlock).join("\n\n");
  const plainText = content; // WhatsApp salida es texto plano

  return { content, plainText, warnings };
}

// ============================================
// ADAPTADOR SOCIAL (LinkedIn, X/Twitter, Instagram, Facebook)
// ============================================

/**
 * Genera texto adaptado para redes sociales desde un RichTextDocument.
 * - Texto plano sin formato (no negrita/cursiva/subrayado)
 * - Enlaces como texto plano
 * - Listas con - seguido del texto
 * - Imágenes no soportadas (se omiten, advertencia richImageNotSupported)
 * - Formato enriquecido no soportado (advertencia richFormatNotSupported)
 */
export function adaptSocial(
  doc: RichTextDocument,
  platform: "linkedin" | "twitter" | "instagram" | "facebook",
): { content: string; plainText: string; warnings: AdapterWarning[] } {
  const warnings: AdapterWarning[] = [];

  // Validar documento para ejecución
  const parseResult = RichTextDocumentExecutionSchema.safeParse(doc);
  if (!parseResult.success) {
    return {
      content: "",
      plainText: "",
      warnings: [],
    };
  }

  // Advertir que el formato enriquecido no es soportado en redes sociales
  warnings.push("richFormatNotSupported");

  function generateInline(inline: RichTextInline): string {
    if (inline.type === "text") {
      return inline.text;
    }
    if (inline.type === "link") {
      const text = inline.children.map((c) => c.type === "text" ? c.text : "").join("");
      return `${text} ${inline.href}`;
    }
    return "";
  }

  function generateBlock(block: RichTextBlock): string {
    switch (block.type) {
      case "paragraph":
        return block.children.map(generateInline).join("");
      case "heading-1":
      case "heading-2":
      case "heading-3":
        // Redes sociales no tienen encabezados, texto plano
        return block.children.map(generateInline).join("");
      case "list-ordered": {
        return block.items.map((item, i) =>
          `- ${item.children.map(generateInline).join("")}`
        ).join("\n");
      }
      case "list-bulleted": {
        return block.items.map((item) =>
          `- ${item.children.map(generateInline).join("")}`
        ).join("\n");
      }
      case "image":
        warnings.push("richImageNotSupported");
        return `[imagen: ${block.alt}]`;
      default:
        return "";
    }
  }

  const content = doc.blocks.map(generateBlock).join("\n\n");
  const plainText = content;

  return { content, plainText, warnings };
}
