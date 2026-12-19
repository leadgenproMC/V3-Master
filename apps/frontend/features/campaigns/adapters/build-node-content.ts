import type {
  EmailFlowNode,
  SocialFlowNode,
  WhatsAppFlowNode,
} from "@/features/campaigns/types/campaign-flow.types";

export interface SocialPlatformWarning {
  platform: "linkedin" | "twitter" | "instagram" | "facebook";
  nonBlocking: true;
}

// ---------------------------------------------------------------------------
// Guardia defensiva: asegura que termsText sea un string no vacío.
// No duplica la validación Zod (máx. 1.000 caracteres, opcional) que ya se
// aplica en la frontera de guardado mediante CampaignFlowSchema.
// Si el valor no es string o está vacío tras trim, devuelve undefined.
// ---------------------------------------------------------------------------
function safeTermsText(termsText: unknown): string | undefined {
  if (typeof termsText !== "string") {
    return undefined;
  }
  const trimmed = termsText.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

// ---------------------------------------------------------------------------
// EMAIL — comportamiento idéntico al aprobado previamente.
// No se modifica el HTML final, el escape XSS ni la posición de termsText.
// ---------------------------------------------------------------------------
function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildNodeEmailHtml(node: EmailFlowNode): string {
  const bodyHtml = `<div style="white-space:pre-wrap">${escapeHtml(node.config.body || "")}</div>`;

  const termsText = safeTermsText(node.config.termsText);
  if (!termsText) {
    return bodyHtml;
  }

  const escapedTerms = escapeHtml(termsText).replaceAll("\n", "<br>");
  const termsHtml = `<p style="font-size:12px;color:#666666;margin-top:20px;border-top:1px solid #dddddd;padding-top:10px">${escapedTerms}</p>`;

  return `${bodyHtml}${termsHtml}`;
}

// ---------------------------------------------------------------------------
// WHATSAPP — texto plano, sin HTML.
// termsText se conserva tal como lo escribió el usuario, sin escape de
// marcadores nativos (* _ ~ \). No es posible distinguir de forma fiable el
// formato intencionado de los caracteres literales, por lo que no se aplica
// escape indiscriminado que destruiría el formato deliberado del usuario.
// Los saltos de línea se preservan.
// ---------------------------------------------------------------------------
export function buildNodeWhatsAppText(node: WhatsAppFlowNode): string {
  const message = node.config.message || "";

  const termsText = safeTermsText(node.config.termsText);
  if (!termsText) {
    return message;
  }

  return `${message}\n\n${termsText}`;
}

// ---------------------------------------------------------------------------
// REDES SOCIALES — texto plano, sin HTML arbitrario.
// termsText se concatena tal como lo escribió el usuario. No se truncan
// términos ni contenido. No se inventan límites de plataforma.
// Las advertencias de plataforma se obtienen por separado mediante
// getSocialPlatformWarnings (no destructivas, informativas).
// ---------------------------------------------------------------------------
export function buildNodeSocialText(node: SocialFlowNode): string {
  const content = node.config.content || "";

  const termsText = safeTermsText(node.config.termsText);
  if (!termsText) {
    return content;
  }

  return `${content}\n\n${termsText}`;
}

// ---------------------------------------------------------------------------
// ADVERTENCIAS DE PLATAFORMA SOCIAL
// No existen límites de caracteres de plataforma registrados en el proyecto.
// Estas advertencias son informativas y no bloqueantes: indican que el
// contenido debe revisarse antes de publicar, sin truncar ni bloquear nada.
// ---------------------------------------------------------------------------
export function getSocialPlatformWarnings(
  node: SocialFlowNode
): SocialPlatformWarning[] {
  const platform = node.config.platform;

  if (!platform) {
    return [];
  }

  return [
    {
      platform,
      nonBlocking: true,
    },
  ];
}
