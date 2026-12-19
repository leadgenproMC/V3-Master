"use client";

import type {
  LegacyFieldMapping,
  NodeConfigWithRich,
  RichTextDocument,
  RichTextBlock,
  RichTextInline,
  RichTextFontSize,
} from "@/features/campaigns/types/rich-document.types";
import {
  countTotalText,
  RichTextDocumentDraftSchema,
} from "@/features/campaigns/validation/rich-document.schema";

// ============================================
// SINCRONIZACIÓN ENTRE richDocument Y CAMPOS LEGACY
// ============================================

// richDocument es la fuente de verdad cuando existe.
// Los campos legacy se derivan determinísticamente de richDocument.
// subject es completamente independiente, nunca derivado de richDocument.

/**
 * Deriva texto plano desde un RichTextDocument.
 * Usado para poblar campos legacy (body, message, content) cuando richDocument existe.
 */
export function derivePlainTextFromRich(doc: RichTextDocument): string {
  return doc.blocks.map(generateBlockPlain).join("\n\n");
}

function generateInlinePlain(inline: RichTextInline): string {
  if (inline.type === "text") {
    return inline.text;
  }
  if (inline.type === "link") {
    return inline.children.map((c) => c.type === "text" ? c.text : "").join("");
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
      return block.items.map((item, i) =>
        `${i + 1}. ${item.children.map(generateInlinePlain).join("")}`
      ).join("\n");
    }
    case "list-bulleted": {
      return block.items.map((item) =>
        `- ${item.children.map(generateInlinePlain).join("")}`
      ).join("\n");
    }
    case "image":
      return `[imagen: ${block.alt}]`;
    default:
      return "";
  }
}

// ============================================
// SINCRONIZACIÓN POR CANAL
// ============================================

/**
 * Resultado de sincronización legacy desde richDocument.
 */
export type SyncLegacyFromRichResult = {
  config: NodeConfigWithRich;
  confirmed: boolean;   // true si el usuario confirmó la operación
  warning?: string;     // advertencia si hay pérdida de formato
};

/**
 * Obtiene el valor actual del campo legacy para un canal dado.
 * subject es independiente y nunca se deriva de richDocument.
 */
export function getLegacyFieldValue(
  config: NodeConfigWithRich,
  channel: "email" | "whatsapp" | "social",
): string | undefined {
  switch (channel) {
    case "email":
      return config.body;
    case "whatsapp":
      return config.message;
    case "social":
      return config.content;
  }
}

/**
 * Establece el valor del campo legacy para un canal dado.
 * subject es independiente y nunca se modifica aquí.
 */
export function setLegacyFieldValue(
  config: NodeConfigWithRich,
  channel: "email" | "whatsapp" | "social",
  value: string,
): NodeConfigWithRich {
  const result: NodeConfigWithRich = { ...config };
  switch (channel) {
    case "email":
      result.body = value;
      break;
    case "whatsapp":
      result.message = value;
      break;
    case "social":
      result.content = value;
      break;
  }
  return result;
}

/**
 * Sincroniza campos legacy desde richDocument.
 * Solo se ejecuta cuando confirmed=true (el usuario confirmó explícitamente
 * que acepta perder el formato enriquecido y conservar solo texto plano).
 * 
 * No permite pérdida silenciosa de formato: requiere confirmación explícita
 * para operaciones iniciadas por el usuario que son destructivas.
 */
export function syncLegacyFromRich(
  config: NodeConfigWithRich,
  channel: "email" | "whatsapp" | "social",
  confirmed: boolean = false,
): SyncLegacyFromRichResult {
  if (!config.richDocument) {
    return { config, confirmed: false };
  }

  if (!confirmed) {
    // No ejecutar sincronización sin confirmación explícita
    return {
      config,
      confirmed: false,
      warning: "Se requiere confirmación explícita para convertir richDocument a texto plano. Se perderá el formato enriquecido.",
    };
  }

  const plainText = derivePlainTextFromRich(config.richDocument);
  const result: NodeConfigWithRich = { ...config };

  switch (channel) {
    case "email":
      result.body = plainText;
      // subject es independiente, no se toca
      break;
    case "whatsapp":
      result.message = plainText;
      break;
    case "social":
      result.content = plainText;
      break;
  }

  return {
    config: result,
    confirmed: true,
  };
}

// ============================================
// IMPORTACIÓN LEGACY → richDocument (explícita)
// ============================================

/**
 * Resultado de importación legacy → richDocument.
 */
export type ImportLegacyToRichResult = {
  document: RichTextDocument;
  warnings: string[];  // Advertencias sobre qué se pierde o no se puede convertir
};

/**
 * Genera un RichTextDocument desde texto plano legacy.
 * Esta operación es explícita: el usuario debe confirmar la conversión.
 * 
 * El parámetro channel ajusta valores por defecto según el canal de destino:
 * - email: tamaño de fuente 16
 * - whatsapp: tamaño de fuente 14
 * - social: tamaño de fuente 14
 *
 * Pérdidas inevitables al importar desde texto plano:
 * - Negrita, cursiva, subrayado se pierden (texto plano no tiene formato)
 * - Encabezados H1-H3 se pierden (todo se convierte a párrafo)
 * - Listas ordenadas/desordenadas se pierden (todo se convierte a párrafo)
 * - Imágenes se pierden (texto plano no tiene referencias a assets)
 * - Enlaces: solo se detectan URLs que ocupan una línea completa
 * - Alineación se pierde (todo se alinea a la izquierda)
 * 
 * La conversión es determinista: el mismo texto siempre produce el mismo documento.
 */
export function importLegacyToRich(
  text: string,
  channel: "email" | "whatsapp" | "social",
): ImportLegacyToRichResult {
  const lines = text.split("\n").filter((line) => line.trim().length > 0);
  const warnings: string[] = [];

  // Tamaño de fuente por defecto según canal
  const defaultFontSize: RichTextFontSize =
    channel === "email" ? 16 : 14;

  // Detectar si hay formato que se perderá
  if (/\*\*[^*]+\*\*/.test(text)) {
    warnings.push("Negrita Markdown (**texto**) se perderá al importar");
  }
  if (/__[^_]+__/.test(text)) {
    warnings.push("Cursiva Markdown (__texto__) se perderá al importar");
  }
  if (/^\d+\.\s+/m.test(text)) {
    warnings.push("Listas numeradas se perderán al importar");
  }
  if (/^[-*]\s+/m.test(text)) {
    warnings.push("Listas con viñetas se perderán al importar");
  }
  if (/^#{1,3}\s/.test(text)) {
    warnings.push("Encabezados Markdown (#, ##, ###) se perderán al importar");
  }
  if (/!\[[^\]]*\]\([^)]+\)/.test(text)) {
    warnings.push("Imágenes Markdown (![alt](url)) se perderán al importar");
  }

  const blocks = lines.map((line) => {
    // Detectar enlaces http/https simples que ocupan toda la línea
    const linkMatch = line.match(/^(https?:\/\/[^\s]+)$/);
    if (linkMatch) {
      return {
        type: "paragraph" as const,
        fontFamily: "inter" as const,
        fontSize: defaultFontSize,
        textAlign: "left" as const,
        children: [
          {
            type: "link" as const,
            href: linkMatch[1],
            children: [{ type: "text" as const, text: linkMatch[1] }],
          },
        ],
      };
    }

    return {
      type: "paragraph" as const,
      fontFamily: "inter" as const,
      fontSize: defaultFontSize,
      textAlign: "left" as const,
      children: [{ type: "text" as const, text: line }],
    };
  });

  return {
    document: {
      type: "document",
      version: 1,
      blocks: blocks.length > 0 ? blocks : [{ type: "paragraph", fontFamily: "inter", fontSize: defaultFontSize, textAlign: "left", children: [] }],
    },
    warnings,
  };
}

// ============================================
// ELIMINACIÓN DE richDocument (volver a legacy)
// ============================================

/**
 * Resultado de eliminación de richDocument.
 */
export type RemoveRichDocumentResult = {
  config: NodeConfigWithRich;
  preserved: boolean;   // true si se pudo regenerar legacy desde una copia
  warning?: string;     // advertencia si se pierde contenido
};

/**
 * Elimina richDocument y regenera campos legacy desde la última versión conocida.
 * Si no existe copia persistida, el contenido enriquecido se pierde y se indica
 * en el resultado. Nunca elimina sin devolver información sobre qué se conserva.
 */
export function removeRichDocument(
  config: NodeConfigWithRich,
  lastKnownRichDocument: RichTextDocument | null,
): RemoveRichDocumentResult {
  // Si hay una copia persistida, regenerar legacy desde ella y eliminar richDocument
  if (lastKnownRichDocument) {
    const plainText = derivePlainTextFromRich(lastKnownRichDocument);
    const result: NodeConfigWithRich = { ...config };
    delete result.richDocument;
    result.body = plainText;
    result.message = plainText;
    result.content = plainText;
    return { config: result, preserved: true };
  }

  // No hay copia: NO eliminar richDocument. Devolver error explícito.
  // El contenido enriquecido se preserva en richDocument.
  return {
    config,
    preserved: false,
    warning: "No se puede eliminar richDocument sin copia persistente: contenido enriquecido se perdería",
  };
}

// ============================================
// CONSISTENCIA DE PERSISTENCIA
// ============================================

/**
 * Resultado detallado de validación de consistencia de persistencia.
 * Indica si el estado es consistente y qué campos presentan conflicto.
 */
export type PersistenceConsistencyResult = {
  consistent: boolean;
  warnings: string[];
  conflictingFields: ("body" | "message" | "content")[];
};

/**
 * Verifica que richDocument y campos legacy sean consistentes antes de persistir.
 * No asume atomicidad de transacción: verifica estado actual.
 * Devuelve los campos específicos en conflicto para permitir bloquear la persistencia.
 */
export function validatePersistenceConsistency(
  config: NodeConfigWithRich,
): PersistenceConsistencyResult {
  const warnings: string[] = [];
  const conflictingFields: ("body" | "message" | "content")[] = [];

  if (config.richDocument && config.body !== undefined) {
    const derivedBody = derivePlainTextFromRich(config.richDocument);
    if (derivedBody !== config.body) {
      warnings.push("richDocument y body no están sincronizados");
      conflictingFields.push("body");
    }
  }

  if (config.richDocument && config.message !== undefined) {
    const derivedMessage = derivePlainTextFromRich(config.richDocument);
    if (derivedMessage !== config.message) {
      warnings.push("richDocument y message no están sincronizados");
      conflictingFields.push("message");
    }
  }

  if (config.richDocument && config.content !== undefined) {
    const derivedContent = derivePlainTextFromRich(config.richDocument);
    if (derivedContent !== config.content) {
      warnings.push("richDocument y content no están sincronizados");
      conflictingFields.push("content");
    }
  }

  return {
    consistent: warnings.length === 0,
    warnings,
    conflictingFields,
  };
}

// ============================================
// LÍMITES AGREGADOS PARA PERSISTENCIA
// ============================================

export function validateRichDocumentLimits(doc: RichTextDocument): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (doc.blocks.length === 0) {
    errors.push("Documento vacío");
  }

  if (doc.blocks.length > 500) {
    errors.push(`Máximo 500 bloques (actual: ${doc.blocks.length})`);
  }

  const totalText = countTotalText(doc);
  if (totalText > 50000) {
    errors.push(`Máximo 50.000 caracteres de texto (actual: ${totalText})`);
  }

  const imageCount = doc.blocks.filter((b) => b.type === "image").length;
  if (imageCount > 50) {
    errors.push(`Máximo 50 imágenes (actual: ${imageCount})`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
