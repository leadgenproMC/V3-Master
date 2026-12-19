// ============================================
// TIPOS PRIMITIVOS
// ============================================

export type RichTextFontSize = 12 | 14 | 16 | 18 | 20 | 24 | 32;

export type RichTextFontFamily =
  | "inter"
  | "roboto"
  | "open-sans"
  | "montserrat"
  | "lato"
  | "source-sans"
  | "poppins";

export type RichTextAlign = "left" | "center" | "right";

// ============================================
// NODOS INLINE (imagen eliminada de inline)
// ============================================

export type RichTextInlineText = {
  type: "text";
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

export type RichTextInlineLink = {
  type: "link";
  href: string;
  children: RichTextInlineText[];  // solo texto, impide enlaces anidados
};

export type RichTextInline = RichTextInlineText | RichTextInlineLink;

// ============================================
// BLOQUES (imagen exclusivamente como bloque)
// ============================================

export type RichTextParagraphBlock = {
  type: "paragraph";
  fontFamily: RichTextFontFamily;
  fontSize: RichTextFontSize;
  textAlign: RichTextAlign;
  children: RichTextInline[];
};

export type RichTextHeadingBlock = {
  type: "heading-1" | "heading-2" | "heading-3";
  fontFamily: RichTextFontFamily;
  fontSize: RichTextFontSize;
  textAlign: RichTextAlign;
  children: RichTextInline[];
};

export type RichTextListOrderedBlock = {
  type: "list-ordered";
  fontFamily: RichTextFontFamily;
  fontSize: RichTextFontSize;
  textAlign: RichTextAlign;
  items: RichTextParagraphBlock[];
};

export type RichTextListBulletedBlock = {
  type: "list-bulleted";
  fontFamily: RichTextFontFamily;
  fontSize: RichTextFontSize;
  textAlign: RichTextAlign;
  items: RichTextParagraphBlock[];
};

export type RichTextImageBlock = {
  type: "image";
  fontFamily: RichTextFontFamily;
  fontSize: RichTextFontSize;
  textAlign: RichTextAlign;
  assetId: string;   // string genérico (MarketingAsset.id es string, no UUID)
  alt: string;
  width?: number;
  height?: number;
};

export type RichTextBlock =
  | RichTextParagraphBlock
  | RichTextHeadingBlock
  | RichTextListOrderedBlock
  | RichTextListBulletedBlock
  | RichTextImageBlock;

// ============================================
// DOCUMENTO RAÍZ
// ============================================

export interface RichTextDocument {
  type: "document";
  version: 1;
  blocks: RichTextBlock[];
}

// ============================================
// ADAPTADORES: UNIÓN DISCRIMINADA DE RESULTADOS
// ============================================

export type AdapterWarning =
  | "asset_not_available"
  | "richImageNotSupported"
  | "richLinkUnsafe"
  | "richFormatLimited"
  | "richFormatNotSupported";

export type AdapterError =
  | "document_empty"
  | "document_invalid"
  | "asset_resolution_failed";

// Unión discriminada: impide combinaciones contradictorias
export type AdapterResult =
  | {
      readonly kind: "ok";
      readonly content: string;      // HTML seguro (email) o texto plano (whatsapp/social)
      readonly plainText: string;
      readonly warnings: [];         // vacío
      readonly errors: [];           // vacío
    }
  | {
      readonly kind: "partial";
      readonly content: string;
      readonly plainText: string;
      readonly warnings: [AdapterWarning, ...AdapterWarning[]];  // al menos una
      readonly errors: [];                                         // vacío
    }
  | {
      readonly kind: "fatal";
      readonly content: never;
      readonly plainText: never;
      readonly warnings: [];         // vacío
      readonly errors: [AdapterError, ...AdapterError[]];  // al menos uno
    };

// ============================================
// RESOLUCIÓN DE ASSETS (multitenant)
// ============================================

// Interna: distingue inexistente vs no autorizado (solo para logging interno)
export type InternalAssetResult =
  | { ok: true; signedUrl: string }
  | { ok: false; error: "asset_not_found" | "asset_unauthorized" };

// Externo: indistinguible para ambos (no revela existencia ni datos de otros workspaces)
export type ExternalAssetResult =
  | { ok: true; signedUrl: string }
  | { ok: false; error: "asset_not_available" };

// ============================================
// CONFIGURACIÓN DE NODO DE CAMPAÑA
// ============================================

export interface NodeConfigWithRich {
  richDocument?: RichTextDocument;  // fuente de verdad cuando existe
  subject?: string;                 // email - completamente independiente
  body?: string;                    // legacy - derivado, solo lectura si richDocument existe
  message?: string;                 // legacy
  content?: string;                 // legacy
}

// ============================================
// MAPEO DE CAMPOS LEGACY POR CANAL
// ============================================

export interface LegacyFieldMapping {
  email: { subject: string; body: string };
  whatsapp: { message: string };
  social: { content: string };
}

// ============================================
// FUENTES Y TAMAÑOS PERMITIDOS
// ============================================

export const RICH_TEXT_FONT_FAMILIES: RichTextFontFamily[] = [
  "inter", "roboto", "open-sans", "montserrat", "lato", "source-sans", "poppins",
];

export const RICH_TEXT_FONT_SIZES: RichTextFontSize[] = [
  12, 14, 16, 18, 20, 24, 32,
];

export const RICH_TEXT_ALIGNS: RichTextAlign[] = ["left", "center", "right"];

// ============================================
// LÍMITES AGREGADOS
// ============================================

export const RICH_DOCUMENT_LIMITS = {
  maxBlocks: 500,
  maxTotalTextChars: 50000,
  maxImages: 50,
  maxLinks: 100,
  maxInlineNodesPerBlock: 200,
  maxListItems: 100,
} as const;
