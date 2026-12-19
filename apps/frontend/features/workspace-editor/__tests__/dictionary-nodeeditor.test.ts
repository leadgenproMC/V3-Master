import { describe, it, expect } from "vitest";

describe("dictionary.nodeEditor.terms (i18n)", () => {
  async function loadDictionary(locale: "es" | "en" | "it") {
    const module = await import(`@/core/i18n/dictionaries/${locale}.json`);
    return module.default ?? module;
  }

  it("ES: expone nodeEditor.terms", async () => {
    const es = await loadDictionary("es");
    expect(es.nodeEditor).toBeDefined();
    expect(es.nodeEditor.terms).toBe("Condiciones de uso");
  });

  it("EN: expone nodeEditor.terms", async () => {
    const en = await loadDictionary("en");
    expect(en.nodeEditor).toBeDefined();
    expect(en.nodeEditor.terms).toBe("Terms of use");
  });

  it("IT: expone nodeEditor.terms", async () => {
    const it = await loadDictionary("it");
    expect(it.nodeEditor).toBeDefined();
    expect(it.nodeEditor.terms).toBe("Condizioni d'uso");
  });

  it("cada locale conserva workspaceEditor y nodeEditor como claves raíz hermanas", async () => {
    for (const locale of ["es", "en", "it"] as const) {
      const dict = await loadDictionary(locale);
      expect(dict.workspaceEditor).toBeDefined();
      expect(dict.nodeEditor).toBeDefined();
      expect(typeof dict.nodeEditor.terms).toBe("string");
      expect(dict.nodeEditor.terms.length).toBeGreaterThan(0);
    }
  });

  it("el objeto combinado (workspaceEditor + nodeEditor) contiene terms", async () => {
    const es = await loadDictionary("es");
    const merged = {
      ...es.workspaceEditor,
      nodeEditor: es.nodeEditor,
    };
    expect(merged.nodeEditor.terms).toBe("Condiciones de uso");
    expect(merged.title).toBe("Editor de estrategia de campaña");
  });
});
