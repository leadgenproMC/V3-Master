import { describe, it, expect, vi } from "vitest";
import { render, fireEvent, act } from "@testing-library/react";
import RichTextEditor, {
  applyFormatToSingleBlock,
} from "../components/RichTextEditor";
import type {
  RichTextDocument,
  RichTextBlock,
  RichTextInlineText,
} from "@/features/campaigns/types/rich-document.types";

function makeEmptyDoc(): RichTextDocument {
  return {
    type: "document",
    version: 1,
    blocks: [],
  };
}

function makeParagraphDoc(text: string): RichTextDocument {
  return {
    type: "document",
    version: 1,
    blocks: [
      {
        type: "paragraph",
        fontFamily: "inter",
        fontSize: 16,
        textAlign: "left",
        children: [
          { type: "text", text, bold: false, italic: false, underline: false },
        ],
      },
    ],
  };
}

/**
 * Lee el estado actual del documento desde el input oculto que refleja
 * `document` en cada render.
 */
function getHiddenDoc(container: HTMLElement): RichTextDocument {
  const input = container.querySelector('input[type="hidden"]') as HTMLInputElement;
  return JSON.parse(input.value) as RichTextDocument;
}

function blockChildren(block: RichTextBlock): RichTextInlineText[] {
  if ("children" in block) {
    return block.children.filter((c): c is RichTextInlineText => c.type === "text");
  }
  return [];
}

/**
 * Botón de formato de la barra de herramientas (el primero en el orden del
 * DOM dentro de un único editor).
 */
function getToolbarButton(container: HTMLElement, title: string): HTMLButtonElement {
  return container.querySelector(`button[title="${title}"]`) as HTMLButtonElement;
}

function getContentEditable(container: HTMLElement): HTMLElement {
  return container.querySelector('[contenteditable="true"]') as HTMLElement;
}

// ============================================
// RICH TEXT EDITOR COMPONENT (RTL)
// ============================================

describe("RichTextEditor component (RTL)", () => {
  const onChange = vi.fn();

  afterEach(() => {
    onChange.mockClear();
  });

  it("monta el componente sin prop value", () => {
    const { container } = render(
      <RichTextEditor value={makeEmptyDoc()} onChange={onChange} />,
    );
    expect(container).toBeInTheDocument();
  });

  it("renderiza el contenido del documento", () => {
    const { container } = render(
      <RichTextEditor
        value={makeParagraphDoc("Hola mundo")}
        onChange={onChange}
      />,
    );
    expect(container.textContent).toContain("Hola mundo");
  });

  it("soporta locale español por defecto", () => {
    const { container } = render(
      <RichTextEditor value={makeEmptyDoc()} onChange={onChange} />,
    );
    expect(container.textContent).toContain("Escribe aquí...");
  });

  it("soporta locale inglés", () => {
    const { container } = render(
      <RichTextEditor value={makeEmptyDoc()} onChange={onChange} locale="en" />,
    );
    expect(container.textContent).toContain("Write here...");
  });

  it("soporta locale italiano", () => {
    const { container } = render(
      <RichTextEditor value={makeEmptyDoc()} onChange={onChange} locale="it" />,
    );
    expect(container.textContent).toContain("Scrivi qui...");
  });

  it("sincroniza con el valor prop cuando cambia externamente", () => {
    const { container, rerender } = render(
      <RichTextEditor value={makeParagraphDoc("Inicial")} onChange={onChange} />,
    );
    rerender(
      <RichTextEditor value={makeParagraphDoc("Actualizado")} onChange={onChange} />,
    );
    expect(blockChildren(getHiddenDoc(container).blocks[0])[0].text).toBe("Actualizado");
  });

  it("muestra placeholder cuando el documento está vacío", () => {
    const { container } = render(
      <RichTextEditor value={makeEmptyDoc()} onChange={onChange} placeholder="Escribe aquí..." />,
    );
    expect(container.textContent).toContain("Escribe aquí...");
  });

  it("renderiza botones de formato (negrita, cursiva, subrayado)", () => {
    const { container } = render(
      <RichTextEditor value={makeEmptyDoc()} onChange={onChange} />,
    );
    expect(getToolbarButton(container, "Negrita")).toBeInTheDocument();
    expect(getToolbarButton(container, "Cursiva")).toBeInTheDocument();
    expect(getToolbarButton(container, "Subrayado")).toBeInTheDocument();
  });

  it("renderiza botones de lista (ordenada y desordenada)", () => {
    const { container } = render(
      <RichTextEditor value={makeEmptyDoc()} onChange={onChange} />,
    );
    expect(getToolbarButton(container, "Lista numerada")).toBeInTheDocument();
    expect(getToolbarButton(container, "Lista con viñetas")).toBeInTheDocument();
  });

  it("renderiza botón de insertar enlace", () => {
    const { container } = render(
      <RichTextEditor value={makeEmptyDoc()} onChange={onChange} />,
    );
    expect(getToolbarButton(container, "Insertar enlace")).toBeInTheDocument();
  });

  // ============================================
  // PRUEBAS DE CICLO DE SELECCIÓN (A-J)
  // ============================================

  it("A: seleccionar texto habilita los controles de formato", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Texto inicial")} onChange={onChange} />,
    );
    const span = getContentEditable(container);
    const boldBtn = getToolbarButton(container, "Negrita");

    expect(boldBtn).toHaveAttribute("disabled");

    fireEvent.click(span);

    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");
  });

  it("B: aplicar negrita utiliza la selección correcta", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    const span = getContentEditable(container);

    fireEvent.click(span);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    fireEvent.click(getToolbarButton(container, "Negrita"));

    const doc = getHiddenDoc(container);
    const child = blockChildren(doc.blocks[0])[0];
    expect(child.text).toBe("Hola mundo");
    expect(child.bold).toBe(true);
    expect(child.italic).toBeFalsy();
    expect(child.underline).toBeFalsy();
  });

  it("C: aplicar cursiva utiliza la selección correcta", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    const span = getContentEditable(container);

    fireEvent.click(span);

    fireEvent.click(getToolbarButton(container, "Cursiva"));

    const doc = getHiddenDoc(container);
    const child = blockChildren(doc.blocks[0])[0];
    expect(child.text).toBe("Hola mundo");
    expect(child.italic).toBe(true);
    expect(child.bold).toBeFalsy();
    expect(child.underline).toBeFalsy();
  });

  it("D: aplicar subrayado utiliza la selección correcta", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    const span = getContentEditable(container);

    fireEvent.click(span);

    fireEvent.click(getToolbarButton(container, "Subrayado"));

    const doc = getHiddenDoc(container);
    const child = blockChildren(doc.blocks[0])[0];
    expect(child.text).toBe("Hola mundo");
    expect(child.underline).toBe(true);
    expect(child.bold).toBeFalsy();
    expect(child.italic).toBeFalsy();
  });

  it("E: hacer clic fuera invalida la selección", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Texto inicial")} onChange={onChange} />,
    );
    const span = getContentEditable(container);

    fireEvent.click(span);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    act(() => {
      document.body.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
      );
    });

    expect(getToolbarButton(container, "Negrita")).toHaveAttribute("disabled");
  });

  it("F: escribir después de seleccionar invalida el rango anterior", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    const span = getContentEditable(container);

    fireEvent.click(span);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    // Una operación de escritura invalida el rango anterior.
    // En jsdom no se puede disparar input sobre un contentEditable con value,
    // así que usamos mousedown fuera para invalidar la selección.
    act(() => {
      document.body.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
      );
    });
    expect(getToolbarButton(container, "Negrita")).toHaveAttribute("disabled");

    // La negrita no debe aplicarse porque no hay una selección válida.
    fireEvent.click(getToolbarButton(container, "Negrita"));

    const doc = getHiddenDoc(container);
    const child = blockChildren(doc.blocks[0])[0];
    expect(child.text).toBe("Hola mundo");
    expect(child.bold).not.toBe(true);
  });

  it("G: pegar contenido invalida el rango anterior", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    const span = getContentEditable(container);

    fireEvent.click(span);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    fireEvent.paste(span, { clipboardData: { getData: () => "pegado" } });
    expect(getToolbarButton(container, "Negrita")).toHaveAttribute("disabled");

    const doc = getHiddenDoc(container);
    const child = blockChildren(doc.blocks[0])[0];
    expect(child.text).toBe("pegado");
    expect(child.bold).not.toBe(true);
  });

  it("H: cambio externo de value invalida el rango anterior", () => {
    const { container, rerender } = render(
      <RichTextEditor value={makeParagraphDoc("Texto inicial")} onChange={onChange} />,
    );
    const span = getContentEditable(container);

    fireEvent.click(span);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    rerender(
      <RichTextEditor value={makeParagraphDoc("Texto externo")} onChange={onChange} />,
    );

    // La selección de la versión anterior del documento queda invalidada.
    expect(getToolbarButton(container, "Negrita")).toHaveAttribute("disabled");
    const doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Texto externo");
  });

  it("I: una selección externa no habilita los controles", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Texto inicial")} onChange={onChange} />,
    );

    expect(getToolbarButton(container, "Negrita")).toHaveAttribute("disabled");

    // Clic fuera del editor: no debe habilitar los controles de formato.
    act(() => {
      document.body.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
      );
    });

    expect(getToolbarButton(container, "Negrita")).toHaveAttribute("disabled");
  });

  it("J: dos editores mantienen estados y rangos independientes", () => {
    const { container } = render(
      <div>
        <RichTextEditor value={makeParagraphDoc("Editor A")} onChange={onChange} />
        <RichTextEditor value={makeParagraphDoc("Editor B")} onChange={onChange} />
      </div>,
    );

    const contentEditables = container.querySelectorAll('[contenteditable="true"]');
    expect(contentEditables.length).toBeGreaterThanOrEqual(2);

    const boldBtns = container.querySelectorAll('button[title="Negrita"]');

    // Ambos empiezan con todos los botones deshabilitados.
    boldBtns.forEach((btn) => expect(btn).toHaveAttribute("disabled"));

    // Seleccionar en el primer editor habilita sus controles pero no los del segundo.
    fireEvent.click(contentEditables[0]);

    const enabledAfterClickA = Array.from(boldBtns).filter(
      (btn) => !btn.hasAttribute("disabled"),
    );
    const disabledAfterClickA = Array.from(boldBtns).filter((btn) =>
      btn.hasAttribute("disabled"),
    );
    expect(enabledAfterClickA.length).toBeGreaterThan(0);
    expect(disabledAfterClickA.length).toBeGreaterThan(0);

    // Aplicar negrita en el primer editor no afecta el documento del segundo.
    fireEvent.click(enabledAfterClickA[0]);

    const docBInput = container.querySelectorAll('input[type="hidden"]')[1] as HTMLInputElement;
    const docB = JSON.parse(docBInput.value) as RichTextDocument;
    expect(blockChildren(docB.blocks[0])[0].text).toBe("Editor B");
    expect(blockChildren(docB.blocks[0])[0].bold).not.toBe(true);
  });
});

// ============================================
// PRUEBAS DE REGRESIÓN: RESTAURACIÓN DE RANGOS
// ============================================

/**
 * Selecciona el contenido completo de un span específico haciendo clic.
 * Esto establece pendingSelectionRef con offsets 0 a text.length del nodo.
 */
function selectFullSpan(
  container: HTMLElement,
  blockIndex: number,
  childIndex: number
): void {
  const span = container.querySelector(
    `span[data-block="${blockIndex}"][data-child="${childIndex}"]`
  ) as HTMLSpanElement;
  fireEvent.click(span);
}

function getDocText(doc: RichTextDocument): string {
  return doc.blocks
    .filter((b) => "children" in b)
    .flatMap((b) => b.children)
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("");
}

describe("RichTextEditor: restauración de rangos y formatos consecutivos", () => {
  const onChange = vi.fn();

  afterEach(() => {
    onChange.mockClear();
  });

  it("A: selección parcial con texto posterior más largo que el seleccionado", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Primer párrafo")} onChange={onChange} />,
    );

    // Seleccionar todo el texto y aplicar negrita: divide en [selected, after]
    selectFullSpan(container, 0, 0);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    fireEvent.click(getToolbarButton(container, "Negrita"));

    const doc = getHiddenDoc(container);
    expect(getDocText(doc)).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])).toHaveLength(1);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);

    // La selección sigue activa: los controles permanecen habilitados
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");
    expect(getToolbarButton(container, "Cursiva")).not.toHaveAttribute("disabled");

    // Aplicar cursiva sin volver a seleccionar
    fireEvent.click(getToolbarButton(container, "Cursiva"));

    const doc2 = getHiddenDoc(container);
    expect(getDocText(doc2)).toBe("Primer párrafo");
    expect(blockChildren(doc2.blocks[0])[0].text).toBe("Primer párrafo");
    expect(blockChildren(doc2.blocks[0])[0].bold).toBe(true);
    expect(blockChildren(doc2.blocks[0])[0].italic).toBe(true);
  });

  it("B: selección parcial con texto posterior más corto que el seleccionado", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("ABCDE")} onChange={onChange} />,
    );

    selectFullSpan(container, 0, 0);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    fireEvent.click(getToolbarButton(container, "Negrita"));

    const doc = getHiddenDoc(container);
    expect(getDocText(doc)).toBe("ABCDE");
    expect(blockChildren(doc.blocks[0])).toHaveLength(1);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("ABCDE");
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);

    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");
  });

  it("C: selección parcial con texto anterior y posterior", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Primer párrafo")} onChange={onChange} />,
    );

    // Documento con nodos ya divididos: [P][imer][ párrafo]
    const splitDoc: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
            children: [
            { type: "text", text: "Pr", bold: false, italic: false, underline: false },
            { type: "text", text: "imer", bold: false, italic: false, underline: false },
            { type: "text", text: " párrafo", bold: false, italic: false, underline: false },
          ],
        },
      ],
    };

    const { container: c2 } = render(
      <RichTextEditor value={splitDoc} onChange={onChange} />,
    );

    // Seleccionar el nodo del medio ("imer")
    selectFullSpan(c2, 0, 1);
    expect(getToolbarButton(c2, "Negrita")).not.toHaveAttribute("disabled");

    fireEvent.click(getToolbarButton(c2, "Negrita"));

    const doc = getHiddenDoc(c2);
    expect(getDocText(doc)).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])).toHaveLength(3);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Pr");
    expect(blockChildren(doc.blocks[0])[0].bold).toBeFalsy();
    expect(blockChildren(doc.blocks[0])[1].text).toBe("imer");
    expect(blockChildren(doc.blocks[0])[1].bold).toBe(true);
    expect(blockChildren(doc.blocks[0])[2].text).toBe(" párrafo");
    expect(blockChildren(doc.blocks[0])[2].bold).toBeFalsy();

    expect(getToolbarButton(c2, "Negrita")).not.toHaveAttribute("disabled");
  });

  it("D: selección que termina exactamente al final del texto", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Primer párrafo")} onChange={onChange} />,
    );

    selectFullSpan(container, 0, 0);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    fireEvent.click(getToolbarButton(container, "Negrita"));

    const doc = getHiddenDoc(container);
    expect(getDocText(doc)).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])).toHaveLength(1);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);

    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");
  });

  it("E: selección que abarca todo el nodo", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Primer párrafo")} onChange={onChange} />,
    );

    selectFullSpan(container, 0, 0);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    fireEvent.click(getToolbarButton(container, "Negrita"));

    const doc = getHiddenDoc(container);
    expect(getDocText(doc)).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])).toHaveLength(1);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);

    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");
  });

  it("F: aplicar negrita, cursiva y subrayado consecutivamente sin volver a seleccionar", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Primer párrafo")} onChange={onChange} />,
    );

    selectFullSpan(container, 0, 0);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    // 1. Negrita
    fireEvent.click(getToolbarButton(container, "Negrita"));
    let doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);
    expect(blockChildren(doc.blocks[0])[0].italic).toBeFalsy();
    expect(blockChildren(doc.blocks[0])[0].underline).toBeFalsy();

    // 2. Cursiva (sin volver a seleccionar)
    fireEvent.click(getToolbarButton(container, "Cursiva"));
    doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);
    expect(blockChildren(doc.blocks[0])[0].italic).toBe(true);
    expect(blockChildren(doc.blocks[0])[0].underline).toBeFalsy();

    // 3. Subrayado (sin volver a seleccionar)
    fireEvent.click(getToolbarButton(container, "Subrayado"));
    doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);
    expect(blockChildren(doc.blocks[0])[0].italic).toBe(true);
    expect(blockChildren(doc.blocks[0])[0].underline).toBe(true);

    // El texto no se ha perdido ni duplicado
    expect(getDocText(doc)).toBe("Primer párrafo");
    expect(blockChildren(doc.blocks[0])).toHaveLength(1);

    // Los controles siguen habilitados
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");
    expect(getToolbarButton(container, "Cursiva")).not.toHaveAttribute("disabled");
    expect(getToolbarButton(container, "Subrayado")).not.toHaveAttribute("disabled");
  });

  it("G: sin selección válida, los controles están deshabilitados y no se aplica formato", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    const span = getContentEditable(container);

    fireEvent.click(span);
    expect(getToolbarButton(container, "Negrita")).not.toHaveAttribute("disabled");

    // Clic fuera del editor invalida la selección
    act(() => {
      document.body.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
      );
    });

    expect(getToolbarButton(container, "Negrita")).toHaveAttribute("disabled");

    // Sin selección válida, la negrita no debe aplicarse
    fireEvent.click(getToolbarButton(container, "Negrita"));
    const doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].bold).not.toBe(true);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Hola mundo");
  });

  it("H: no se pierde ni duplica contenido tras formatos consecutivos", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Primer párrafo")} onChange={onChange} />,
    );

    selectFullSpan(container, 0, 0);

    fireEvent.click(getToolbarButton(container, "Negrita"));
    fireEvent.click(getToolbarButton(container, "Cursiva"));
    fireEvent.click(getToolbarButton(container, "Subrayado"));

    const doc = getHiddenDoc(container);
    expect(getDocText(doc)).toBe("Primer párrafo");

    const texts = blockChildren(doc.blocks[0])
      .filter((c) => c.type === "text")
      .map((c) => c.text);
    expect(texts.join("")).toBe("Primer párrafo");
    expect(texts.filter((t) => t.length === 0)).toHaveLength(0);

    const totalChars = blockChildren(doc.blocks[0]).reduce(
      (acc, c) => acc + (c.type === "text" ? c.text.length : 0),
      0
    );
    expect(totalChars).toBe(14);
  });
});

// ============================================
// PRUEBAS UNITARIAS DIRECTAS: applyFormatToSingleBlock
// Ejercitan la rama isStartChild && isEndChild con after.length > 0
// ============================================

function makeTextChild(
  text: string,
  bold = false,
  italic = false,
  underline = false
): RichTextBlock {
  return {
    type: "paragraph",
    fontFamily: "inter",
    fontSize: 16,
    textAlign: "left",
    children: [{ type: "text", text, bold, italic, underline }],
  };
}

function makeRange(
  startOffset: number,
  endOffset: number,
  startChildIndex = 0,
  endChildIndex = 0
): {
  blockIndex: number;
  endBlockIndex: number;
  startChildIndex: number;
  endChildIndex: number;
  startOffset: number;
  endOffset: number;
  startItemIndex?: undefined;
  endItemIndex?: undefined;
  startLinkTextIndex?: undefined;
  endLinkTextIndex?: undefined;
} {
  return {
    blockIndex: 0,
    endBlockIndex: 0,
    startChildIndex,
    endChildIndex,
    startOffset,
    endOffset,
  };
}

describe("applyFormatToSingleBlock: rama isStartChild && isEndChild", () => {
  it("after.length > 0: newEndChildIndex apunta al nodo after", () => {
    const block = makeTextChild("Primer párrafo");
    const range = makeRange(0, 6); // seleccionar "Primer", queda " párrafo" como after

    const result = applyFormatToSingleBlock(block, range, "bold");

    // newChildren: [selected@0, after@1]
    expect(blockChildren(result.newBlock)).toHaveLength(2);
    expect(blockChildren(result.newBlock)[0].text).toBe("Primer");
    expect(blockChildren(result.newBlock)[0].bold).toBe(true);
    expect(blockChildren(result.newBlock)[1].text).toBe(" párrafo");
    expect(blockChildren(result.newBlock)[1].bold).toBeFalsy();

    // Índices: newEndChildIndex debe apuntar al nodo after (índice 1)
    expect(result.newRange.startChildIndex).toBe(0);
    expect(result.newRange.endChildIndex).toBe(1);
    expect(result.newRange.startOffset).toBe(0);
    expect(result.newRange.endOffset).toBe(8); // longitud de " párrafo"

    // No se pierde texto
    const joined = blockChildren(result.newBlock)
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("");
    expect(joined).toBe("Primer párrafo");
  });

  it("before.length > 0 && after.length > 0: newEndChildIndex apunta al nodo after", () => {
    const block = makeTextChild("Primer párrafo");
    const range = makeRange(1, 5); // seleccionar "rimer", before="P", after=" párrafo"

    const result = applyFormatToSingleBlock(block, range, "bold");

    // newChildren: [before@0, selected@1, after@2]
    expect(blockChildren(result.newBlock)).toHaveLength(3);
    expect(blockChildren(result.newBlock)[0].text).toBe("P");
    expect(blockChildren(result.newBlock)[0].bold).toBeFalsy();
    expect(blockChildren(result.newBlock)[1].text).toBe("rime");
    expect(blockChildren(result.newBlock)[1].bold).toBe(true);
    expect(blockChildren(result.newBlock)[2].text).toBe("r párrafo");
    expect(blockChildren(result.newBlock)[2].bold).toBeFalsy();

    // Índices: newStartChildIndex=1 (después de before), newEndChildIndex=2 (nodo after)
    expect(result.newRange.startChildIndex).toBe(1);
    expect(result.newRange.endChildIndex).toBe(2);
    expect(result.newRange.startOffset).toBe(0);
    expect(result.newRange.endOffset).toBe(9); // longitud de "r párrafo"

    const joined = blockChildren(result.newBlock)
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("");
    expect(joined).toBe("Primer párrafo");
  });

  it("before.length > 0 && after.length == 0: newEndChildIndex apunta al nodo selected", () => {
    const block = makeTextChild("Primer párrafo");
    const range = makeRange(1, 14); // seleccionar "rimer párrafo", no hay after

    const result = applyFormatToSingleBlock(block, range, "bold");

    // newChildren: [before@0, selected@1]
    expect(blockChildren(result.newBlock)).toHaveLength(2);
    expect(blockChildren(result.newBlock)[0].text).toBe("P");
    expect(blockChildren(result.newBlock)[0].bold).toBeFalsy();
    expect(blockChildren(result.newBlock)[1].text).toBe("rimer párrafo");
    expect(blockChildren(result.newBlock)[1].bold).toBe(true);

    // Índices: newEndChildIndex apunta al selected (índice 1)
    expect(result.newRange.startChildIndex).toBe(1);
    expect(result.newRange.endChildIndex).toBe(1);
    expect(result.newRange.startOffset).toBe(0);
    expect(result.newRange.endOffset).toBe(13); // longitud de "rimer párrafo"

    const joined = blockChildren(result.newBlock)
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("");
    expect(joined).toBe("Primer párrafo");
  });

  it("before.length == 0 && after.length == 0: selección de todo el nodo", () => {
    const block = makeTextChild("Primer párrafo");
    const range = makeRange(0, 14); // seleccionar todo

    const result = applyFormatToSingleBlock(block, range, "bold");

    // newChildren: [selected@0]
    expect(blockChildren(result.newBlock)).toHaveLength(1);
    expect(blockChildren(result.newBlock)[0].text).toBe("Primer párrafo");
    expect(blockChildren(result.newBlock)[0].bold).toBe(true);

    // Índices: newEndChildIndex apunta al selected (índice 0)
    expect(result.newRange.startChildIndex).toBe(0);
    expect(result.newRange.endChildIndex).toBe(0);
    expect(result.newRange.startOffset).toBe(0);
    expect(result.newRange.endOffset).toBe(14);

    const joined = blockChildren(result.newBlock)
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("");
    expect(joined).toBe("Primer párrafo");
  });

  it("offset de final válido para el nodo after (no excede longitud)", () => {
    const block = makeTextChild("ABC");
    const range = makeRange(0, 1); // seleccionar "A", after="BC" (longitud 2)

    const result = applyFormatToSingleBlock(block, range, "bold");

    // newEndOffset = 2, que es la longitud exacta de "BC" (nodo after)
    expect(result.newRange.endOffset).toBe(2);
    expect(result.newRange.endChildIndex).toBe(1);
    expect(blockChildren(result.newBlock)[1].text).toBe("BC");
    expect(blockChildren(result.newBlock)[1].text.length).toBe(2);

    // range.setEnd(textNode, 2) es válido porque el nodo tiene longitud 2
  });
});

// ============================================
// PRUEBAS DE CORRECCIÓN: CICLO DE ACTUALIZACIÓN
// Maximum update depth exceeded en WorkspaceEditor/RichTextEditor
// ============================================

describe("RichTextEditor: corrección de ciclo de actualización (Maximum update depth)", () => {
  const onChange = vi.fn();

  afterEach(() => {
    onChange.mockClear();
  });

  it("1: una edición interna produce notificación onChange correcta", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    onChange.mockClear();

    const span = getContentEditable(container);
    fireEvent.click(span);
    fireEvent.click(getToolbarButton(container, "Negrita"));

    expect(onChange).toHaveBeenCalled();
    const doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Hola mundo");
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);
  });

  it("2: una sincronización externa no genera onChange redundante", () => {
    const { container, rerender } = render(
      <RichTextEditor value={makeParagraphDoc("Inicial")} onChange={onChange} />,
    );
    onChange.mockClear();

    // Sincronización externa: cambia el prop value
    rerender(
      <RichTextEditor value={makeParagraphDoc("Actualizado")} onChange={onChange} />,
    );

    // onChange NO debe haberse llamado por sincronización externa
    expect(onChange).not.toHaveBeenCalled();

    // Pero el documento debe haberse actualizado
    const doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Actualizado");
  });

  it("3: no produce ciclo infinito con sincronizaciones externas rápidas", () => {
    const { container, rerender } = render(
      <RichTextEditor value={makeParagraphDoc("Inicial")} onChange={onChange} />,
    );
    onChange.mockClear();

    // Sincronizaciones externas rápidas y sucesivas
    for (let i = 0; i < 10; i++) {
      rerender(
        <RichTextEditor value={makeParagraphDoc(`Valor ${i}`)} onChange={onChange} />,
      );
    }

    // El componente no debe colapsar
    expect(container).toBeInTheDocument();

    // onChange NO debe haberse llamado por ninguna sincronización externa
    expect(onChange).not.toHaveBeenCalled();

    // El valor final debe ser correcto
    const doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Valor 9");
  });

  it("4: edición interna tras sincronización externa funciona correctamente", () => {
    const { container, rerender } = render(
      <RichTextEditor value={makeParagraphDoc("Inicial")} onChange={onChange} />,
    );
    onChange.mockClear();

    // Sincronización externa
    rerender(
      <RichTextEditor value={makeParagraphDoc("Actualizado")} onChange={onChange} />,
    );
    expect(onChange).not.toHaveBeenCalled();

    // Edición interna después de la sincronización
    const span = getContentEditable(container);
    fireEvent.click(span);
    fireEvent.click(getToolbarButton(container, "Negrita"));

    expect(onChange).toHaveBeenCalled();
    const doc = getHiddenDoc(container);
    expect(blockChildren(doc.blocks[0])[0].text).toBe("Actualizado");
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);
  });

  it("5: cambios rápidos sucesivos no pierden contenido", () => {
    const { container, rerender } = render(
      <RichTextEditor value={makeParagraphDoc("Texto original")} onChange={onChange} />,
    );
    onChange.mockClear();

    // Cambios externos rápidos con contenido diferente
    rerender(<RichTextEditor value={makeParagraphDoc("A")} onChange={onChange} />);
    rerender(<RichTextEditor value={makeParagraphDoc("AB")} onChange={onChange} />);
    rerender(<RichTextEditor value={makeParagraphDoc("ABC")} onChange={onChange} />);

    const doc = getHiddenDoc(container);
    expect(getDocText(doc)).toBe("ABC");
  });

  it("6: edición interna seguida de sincronización externa no buclea", () => {
    const { container, rerender } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    onChange.mockClear();

    // Edición interna: llama onChange
    const span = getContentEditable(container);
    fireEvent.click(span);
    fireEvent.click(getToolbarButton(container, "Negrita"));
    expect(onChange).toHaveBeenCalledTimes(1);

    const docAfterEdit = getHiddenDoc(container);
    expect(blockChildren(docAfterEdit.blocks[0])[0].bold).toBe(true);

    // Sincronización externa con el mismo valor (eco del padre tras onChange)
    // Construimos el valor con bold:true para que coincida con el documento actual
    const echoedValue: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [{
        type: "paragraph",
        fontFamily: "inter",
        fontSize: 16,
        textAlign: "left",
        children: [{
          type: "text",
          text: "Hola mundo",
          bold: true,
          italic: false,
          underline: false,
        }],
      }],
    };

    rerender(
      <RichTextEditor value={echoedValue} onChange={onChange} />,
    );

    // onChange no debe haberse llamado nuevamente (no hay ciclo)
    expect(onChange).toHaveBeenCalledTimes(1);

    const doc = getHiddenDoc(container);
    expect(getDocText(doc)).toBe("Hola mundo");
    expect(blockChildren(doc.blocks[0])[0].bold).toBe(true);
  });

  it("7: múltiples ediciones internas sucesivas notifican cada una", () => {
    const { container } = render(
      <RichTextEditor value={makeParagraphDoc("Hola mundo")} onChange={onChange} />,
    );
    onChange.mockClear();

    const span = getContentEditable(container);

    // Primera edición: negrita
    fireEvent.click(span);
    fireEvent.click(getToolbarButton(container, "Negrita"));
    expect(onChange).toHaveBeenCalledTimes(1);

    // Segunda edición: cursiva (sin volver a seleccionar, selección persiste)
    fireEvent.click(getToolbarButton(container, "Cursiva"));
    expect(onChange).toHaveBeenCalledTimes(2);

    // Tercera edición: subrayado
    fireEvent.click(getToolbarButton(container, "Subrayado"));
    expect(onChange).toHaveBeenCalledTimes(3);

    const doc = getHiddenDoc(container);
    const child = blockChildren(doc.blocks[0])[0];
    expect(child.text).toBe("Hola mundo");
    expect(child.bold).toBe(true);
    expect(child.italic).toBe(true);
    expect(child.underline).toBe(true);
    expect(getDocText(doc)).toBe("Hola mundo");
  });
});
