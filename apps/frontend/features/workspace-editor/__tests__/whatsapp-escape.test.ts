import { describe, it, expect } from "vitest";
import {
  escapeWhatsAppLiterals,
  escapeHtmlText,
  isSafeUrl,
} from "@/features/campaigns/validation/rich-document.schema";

// ============================================
// ESCAPE WHATSAPP LITERALS (M-06)
// ============================================

describe("escapeWhatsAppLiterals (M-06)", () => {
  it("escapa asteriscos (negrita)", () => {
    expect(escapeWhatsAppLiterals("Texto *negrita* literal")).toBe(
      "Texto \\*negrita\\* literal",
    );
  });

  it("escapa guiones bajos (cursiva)", () => {
    expect(escapeWhatsAppLiterals("Texto _cursiva_ literal")).toBe(
      "Texto \\_cursiva\\_ literal",
    );
  });

  it("escapa tilde (tachado)", () => {
    expect(escapeWhatsAppLiterals("Texto ~tachado~ literal")).toBe(
      "Texto \\~tachado\\~ literal",
    );
  });

  it("escapa backslash primero", () => {
    expect(escapeWhatsAppLiterals("Ruta\\archivo")).toBe(
      "Ruta\\\\archivo",
    );
  });

  it("escapa múltiples caracteres especiales", () => {
    expect(escapeWhatsAppLiterals("*a*_b_~c~\\d")).toBe(
      "\\*a\\*\\_b\\_\\~c\\~\\\\d",
    );
  });

  it("no altera texto sin caracteres especiales", () => {
    expect(escapeWhatsAppLiterals("Texto normal")).toBe("Texto normal");
  });

  it("maneja string vacío", () => {
    expect(escapeWhatsAppLiterals("")).toBe("");
  });
});

// ============================================
// IS SAFE URL (H-02, M-06)
// ============================================

describe("isSafeUrl (H-02, M-06)", () => {
  it("acepta http", () => {
    expect(isSafeUrl("http://example.com")).toBe(true);
  });

  it("acepta https", () => {
    expect(isSafeUrl("https://example.com")).toBe(true);
  });

  it("rechaza javascript", () => {
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
  });

  it("rechaza ftp", () => {
    expect(isSafeUrl("ftp://files.com")).toBe(false);
  });

  it("rechaza cadena vacía", () => {
    expect(isSafeUrl("")).toBe(false);
  });

  it("rechaza cadenas no URL", () => {
    expect(isSafeUrl("no-es-una-url")).toBe(false);
  });
});

// ============================================
// ESCAPE HTML TEXT (B-02)
// ============================================

describe("escapeHtmlText (B-02)", () => {
  it("escapa ampersand", () => {
    expect(escapeHtmlText("A & B")).toBe("A &amp; B");
  });

  it("escapa menor que", () => {
    expect(escapeHtmlText("a < b")).toBe("a &lt; b");
  });

  it("escapa mayor que", () => {
    expect(escapeHtmlText("a > b")).toBe("a &gt; b");
  });

  it("escapa comilla doble", () => {
    expect(escapeHtmlText('he dicho "hola"')).toBe(
      'he dicho &quot;hola&quot;',
    );
  });

  it("escapa comilla simple", () => {
    expect(escapeHtmlText("it's")).toBe("it&#39;s");
  });
});
