"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Underline,
  ListOrdered,
  List,
  Link,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Heading1,
  Heading2,
  Heading3,
  Plus,
  X,
  Sparkles,
} from "lucide-react";

import type {
  RichTextBlock,
  RichTextDocument,
  RichTextInline,
  RichTextInlineLink,
  RichTextInlineText,
  RichTextParagraphBlock,
  RichTextFontFamily,
  RichTextFontSize,
  RichTextAlign,
} from "@/features/campaigns/types/rich-document.types";
import {
  countInlineNodesInBlock,
  countLinksInBlock,
  RichTextDocumentDraftSchema,
  escapeWhatsAppLiterals,
} from "@/features/campaigns/validation/rich-document.schema";
import { RICH_DOCUMENT_LIMITS } from "@/features/campaigns/types/rich-document.types";

// ============================================
// TIPOS DE SELECCIÓN DE TEXTO
// ============================================

interface TextRange {
  blockIndex: number;
  endBlockIndex: number;
  startChildIndex: number;
  endChildIndex: number;
  startOffset: number;
  endOffset: number;
  startItemIndex?: number;
  endItemIndex?: number;
  startLinkTextIndex?: number;
  endLinkTextIndex?: number;
}

interface TextNodeRefEntry {
  blockIndex: number;
  childIndex: number;
  itemIndex?: number;
  element: HTMLSpanElement;
}

// Ref para rastrear la selección pendiente de restauración después del re-render de React.
// Se llena cuando el usuario selecciona texto y se vacía una vez que el DOM está actualizado
// y el rango ha sido restaurado.
const EMPTY_DOCUMENT: RichTextDocument = {
  type: "document",
  version: 1,
  blocks: [],
};

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object"
  ) {
    return false;
  }

  const keysA = Object.keys(a as Record<string, unknown>);
  const keysB = Object.keys(b as Record<string, unknown>);
  if (keysA.length !== keysB.length) {
    return false;
  }

  for (const key of keysA) {
    if (
      !Object.prototype.hasOwnProperty.call(b, key) ||
      !deepEqual(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      )
    ) {
      return false;
    }
  }
  return true;
}

function createParagraph(
  text: string = "",
  fontFamily: RichTextFontFamily = "inter",
  fontSize: RichTextFontSize = 16,
  textAlign: RichTextAlign = "left",
): RichTextBlock {
  return {
    type: "paragraph",
    fontFamily,
    fontSize,
    textAlign,
    children: text
      ? [{ type: "text", text, bold: false, italic: false, underline: false }]
      : [],
  };
}

function createHeading(
  level: "heading-1" | "heading-2" | "heading-3",
  text: string = "",
  fontFamily: RichTextFontFamily = "inter",
  fontSize: RichTextFontSize = 24,
  textAlign: RichTextAlign = "left",
): RichTextBlock {
  const sizeMap: Record<"heading-1" | "heading-2" | "heading-3", RichTextFontSize> = {
    "heading-1": 32,
    "heading-2": 24,
    "heading-3": 20,
  };
  return {
    type: level,
    fontFamily,
    fontSize: sizeMap[level],
    textAlign,
    children: text
      ? [{ type: "text", text, bold: false, italic: false, underline: false }]
      : [],
  };
}

function createList(
  ordered: boolean,
  fontFamily: RichTextFontFamily = "inter",
  fontSize: RichTextFontSize = 16,
  textAlign: RichTextAlign = "left",
): RichTextBlock {
  return {
    type: ordered ? "list-ordered" : "list-bulleted",
    fontFamily,
    fontSize,
    textAlign,
    items: [
      {
        type: "paragraph",
        fontFamily,
        fontSize,
        textAlign,
        children: [],
      },
    ],
  };
}

function createImageBlock(
  assetId: string,
  alt: string,
  fontFamily: RichTextFontFamily = "inter",
  fontSize: RichTextFontSize = 16,
  textAlign: RichTextAlign = "left",
): RichTextBlock {
  return {
    type: "image",
    fontFamily,
    fontSize,
    textAlign,
    assetId,
    alt,
  };
}

// ============================================
// FUNCIONES DE FORMATO DE RANGO DE TEXTO
// ============================================

/**
 * Aplica un formato (bold/italic/underline) a un rango de texto que puede
 * abarcar uno o varios bloques consecutivos.
 *
 * Soporta selección parcial dentro de un nodo, selección de varios nodos
 * inline consecutivos del mismo bloque, y selección que atraviesa varios
 * bloques distintos (incluidos bloques de lista).
 *
 * Para cada bloque, divide los nodos afectados en [antes, seleccionado, despues]
 * y aplica el formato solo a la parte seleccionada. Los segmentos anteriores
 * y posteriores se conservan intactos.
 *
 * Devuelve un rango recalculado que corresponde al documento transformado,
 * no los índices originales del documento previo.
 */
function applyFormatToRangeMulti(
  blocks: RichTextBlock[],
  range: TextRange,
  format: "bold" | "italic" | "underline",
): { newBlocks: RichTextBlock[]; newRange: TextRange } {
  const { blockIndex: startBlockIndex, endBlockIndex } = range;

  const newBlocks = [...blocks];

  // Rango recalculado: se rastrea el extremo inicial del primer bloque
  // transformado y el extremo final del último bloque transformado, para
  // combinarlos en un rango coherente con el documento resultante.
  let startRange: TextRange | null = null;
  let endRange: TextRange | null = null;

  for (let bi = startBlockIndex; bi <= endBlockIndex; bi++) {
    const block = newBlocks[bi];
    if (!block) continue;

    const isStartBlock = bi === startBlockIndex;
    const isEndBlock = bi === endBlockIndex;

    if ("children" in block) {
      // Bloques normales (paragraph, heading-1/2/3)
      const effStartChild = isStartBlock ? range.startChildIndex : 0;
      const effEndChild = isEndBlock
        ? range.endChildIndex
        : block.children.length - 1;
      const effStartOffset = isStartBlock ? range.startOffset : 0;
      const lastChild = block.children[block.children.length - 1];
      const effEndOffset = isEndBlock
        ? range.endOffset
        : lastChild?.type === "text"
          ? lastChild.text.length
          : 0;

      const localRange: TextRange = {
        blockIndex: bi,
        endBlockIndex: bi,
        startChildIndex: effStartChild,
        endChildIndex: effEndChild,
        startOffset: effStartOffset,
        endOffset: effEndOffset,
        startItemIndex: undefined,
        endItemIndex: undefined,
      };

      const result = applyFormatToSingleBlock(block, localRange, format);
      newBlocks[bi] = result.newBlock;

      if (isStartBlock) {
        startRange = result.newRange;
      }
      if (isEndBlock) {
        endRange = result.newRange;
      }
    } else if ("items" in block) {
      // Bloques de lista (list-ordered, list-bulleted)
      const effStartItem = isStartBlock
        ? (range.startItemIndex ?? 0)
        : 0;
      const effEndItem = isEndBlock
        ? (range.endItemIndex ?? block.items.length - 1)
        : block.items.length - 1;

      const newItems: RichTextParagraphBlock[] = [...block.items];

      for (let ii = effStartItem; ii <= effEndItem; ii++) {
        const item = newItems[ii];
        if (!item || !("children" in item)) continue;

        const isStartItem = ii === effStartItem;
        const isEndItem = ii === effEndItem;

        const effStartChild = isStartItem ? range.startChildIndex : 0;
        const effEndChild = isEndItem
          ? range.endChildIndex
          : item.children.length - 1;
        const effStartOffset = isStartItem ? range.startOffset : 0;
        const lastChild = item.children[item.children.length - 1];
        const effEndOffset = isEndItem
          ? range.endOffset
          : lastChild?.type === "text"
            ? lastChild.text.length
            : 0;

        const localRange: TextRange = {
          blockIndex: bi,
          endBlockIndex: bi,
          startChildIndex: effStartChild,
          endChildIndex: effEndChild,
          startOffset: effStartOffset,
          endOffset: effEndOffset,
          startItemIndex: ii,
          endItemIndex: ii,
        };

        const itemBlock: RichTextBlock = { ...item };
        const result = applyFormatToSingleBlock(itemBlock, localRange, format);
        if (result.newBlock.type === "paragraph") {
          newItems[ii] = result.newBlock;
        }

        if (isStartItem) {
          startRange = {
            ...result.newRange,
            startItemIndex: ii,
            endItemIndex: ii,
          };
        }
        if (isEndItem) {
          endRange = {
            ...result.newRange,
            startItemIndex: ii,
            endItemIndex: ii,
          };
        }
      }

      const newListBlock = { ...block };
      newListBlock.items = newItems;
      newBlocks[bi] = newListBlock;
    }
  }

  // Combinar el extremo inicial del primer bloque transformado con el
  // extremo final del último bloque transformado.
  const combinedRange: TextRange = {
    blockIndex: startRange?.blockIndex ?? startBlockIndex,
    endBlockIndex: endRange?.endBlockIndex ?? endBlockIndex,
    startChildIndex: startRange?.startChildIndex ?? range.startChildIndex,
    endChildIndex: endRange?.endChildIndex ?? range.endChildIndex,
    startOffset: startRange?.startOffset ?? range.startOffset,
    endOffset: endRange?.endOffset ?? range.endOffset,
    startItemIndex: startRange?.startItemIndex ?? range.startItemIndex,
    endItemIndex: endRange?.endItemIndex ?? range.endItemIndex,
  };

  return {
    newBlocks,
    newRange: combinedRange,
  };
}

/**
 * Aplica un formato a un rango de texto dentro de un único bloque.
 * Lógica de división de nodos para selección parcial o multinodo.
 * Devuelve el rango recalculado para el bloque transformado.
 */
export function applyFormatToSingleBlock(
  block: RichTextBlock,
  range: TextRange,
  format: "bold" | "italic" | "underline",
): { newBlock: RichTextBlock; newRange: TextRange } {
  if ("children" in block) {
    const children = block.children;
    const { startChildIndex, endChildIndex, startOffset, endOffset } = range;

    const newChildren: RichTextInline[] = [];
    let newStartChildIndex = startChildIndex;
    let newEndChildIndex = endChildIndex;
    let newStartOffset = startOffset;
    let newEndOffset = endOffset;
    let offsetShift = 0;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];

      if (i < startChildIndex || i > endChildIndex) {
        newChildren.push(child);
        continue;
      }

      if (child.type === "link") {
        // Aplicar formato al texto dentro de un enlace.
        // Los offsets son sobre el texto concatenado de todos los
        // hijos tipo "text" del enlace.
        const linkChildren = child.children;
        const fullLinkText = linkChildren
          .filter((c) => c.type === "text")
          .map((c) => c.text)
          .join("");

        const linkStartOffset = Math.max(0, Math.min(startOffset, fullLinkText.length));
        const linkEndOffset = Math.max(linkStartOffset, Math.min(endOffset, fullLinkText.length));

        const newLinkChildren: RichTextInline[] = [];
        let charAccum = 0;
        let newStartLinkTextIndex: number | undefined;
        let newEndLinkTextIndex: number | undefined;

        for (let ci = 0; ci < linkChildren.length; ci++) {
          const lc = linkChildren[ci];
          if (lc.type !== "text") {
            newLinkChildren.push(lc);
            continue;
          }

          const lcStart = charAccum;
          const lcEnd = charAccum + lc.text.length;
          const overlapStart = Math.max(linkStartOffset, lcStart);
          const overlapEnd = Math.min(linkEndOffset, lcEnd);

          if (overlapStart < overlapEnd) {
            // Este hijo de texto está parcialmente o totalmente dentro del rango
            if (newStartLinkTextIndex === undefined) {
              newStartLinkTextIndex = ci;
            }
            newEndLinkTextIndex = ci;

            const before = lc.text.slice(0, overlapStart - lcStart);
            const selected = lc.text.slice(overlapStart - lcStart, overlapEnd - lcStart);
            const after = lc.text.slice(overlapEnd - lcStart);

            if (before.length > 0) {
              newLinkChildren.push({ ...lc, text: before });
            }
            newLinkChildren.push({
              ...lc,
              text: selected,
              [format]: !lc[format as keyof RichTextInlineText],
            });
            if (after.length > 0) {
              newLinkChildren.push({ ...lc, text: after });
            }
          } else {
            newLinkChildren.push(lc);
          }

          charAccum = lcEnd;
        }

        newChildren.push({
          ...child,
          children: newLinkChildren as RichTextInlineText[],
        });

        // Actualizar los índices de link text en el rango devuelto
        if (i === startChildIndex && newStartLinkTextIndex !== undefined) {
          range.startLinkTextIndex = newStartLinkTextIndex;
        }
        if (i === endChildIndex && newEndLinkTextIndex !== undefined) {
          range.endLinkTextIndex = newEndLinkTextIndex;
        }

        continue;
      }

      if (child.type !== "text") {
        newChildren.push(child);
        continue;
      }

      const fullText = child.text;
      const isStartChild = i === startChildIndex;
      const isEndChild = i === endChildIndex;

      if (isStartChild && isEndChild) {
        const before = fullText.slice(0, startOffset);
        const selected = fullText.slice(startOffset, endOffset);
        const after = fullText.slice(endOffset);

        if (before.length > 0) {
          newChildren.push({ ...child, text: before });
          newStartChildIndex = i + 1;
          newStartOffset = 0;
          offsetShift += 1;
        }
        newChildren.push({
          ...child,
          text: selected,
          [format]: !child[format as keyof RichTextInlineText],
        });
        if (after.length > 0) {
          newChildren.push({ ...child, text: after });
          newEndChildIndex = newStartChildIndex + 1;
          newEndOffset = after.length;
        } else {
          newEndChildIndex = newStartChildIndex;
          newEndOffset = selected.length;
        }
      } else if (isStartChild) {
        const before = fullText.slice(0, startOffset);
        const selected = fullText.slice(startOffset);

        if (before.length > 0) {
          newChildren.push({ ...child, text: before });
          newStartChildIndex = i + 1;
          newStartOffset = 0;
          offsetShift += 1;
        }
        newChildren.push({
          ...child,
          text: selected,
          [format]: !child[format as keyof RichTextInlineText],
        });
      } else if (isEndChild) {
        const selected = fullText.slice(0, endOffset);
        const after = fullText.slice(endOffset);

        newChildren.push({
          ...child,
          text: selected,
          [format]: !child[format as keyof RichTextInlineText],
        });
        if (after.length > 0) {
          newChildren.push({ ...child, text: after });
        }
        newEndChildIndex = i + offsetShift;
        newEndOffset = selected.length;
      } else {
        newChildren.push({
          ...child,
          [format]: !child[format as keyof RichTextInlineText],
        });
      }
    }

    const newBlock = { ...block };
    newBlock.children = newChildren;
    return {
      newBlock,
      newRange: {
        blockIndex: range.blockIndex,
        endBlockIndex: range.endBlockIndex,
        startChildIndex: newStartChildIndex,
        endChildIndex: newEndChildIndex,
        startOffset: newStartOffset,
        endOffset: newEndOffset,
        startItemIndex: range.startItemIndex,
        endItemIndex: range.endItemIndex,
      },
    };
  }
  return { newBlock: block, newRange: range };
}

// ============================================
// OPCIONES DE UI
// ============================================

const FONT_FAMILY_OPTIONS: { value: RichTextFontFamily; label: string }[] = [
  { value: "inter", label: "Inter" },
  { value: "roboto", label: "Roboto" },
  { value: "open-sans", label: "Open Sans" },
  { value: "montserrat", label: "Montserrat" },
  { value: "lato", label: "Lato" },
  { value: "source-sans", label: "Source Sans" },
  { value: "poppins", label: "Poppins" },
];

const FONT_SIZE_OPTIONS: { value: RichTextFontSize; label: string }[] = [
  { value: 12, label: "12px" },
  { value: 14, label: "14px" },
  { value: 16, label: "16px" },
  { value: 18, label: "18px" },
  { value: 20, label: "20px" },
  { value: 24, label: "24px" },
  { value: 32, label: "32px" },
];

export default function RichTextEditor({
  value,
  onChange,
  locale = "es",
  className = "",
  placeholder = "",
}: {
  value: RichTextDocument | null;
  onChange: (value: RichTextDocument) => void;
  locale?: string;
  className?: string;
  placeholder?: string;
}) {
  const [document, setDocument] = useState<RichTextDocument>(
    value || EMPTY_DOCUMENT,
  );
  const textNodeRefs = useRef<Map<string, TextNodeRefEntry>>(new Map());
  const pendingSelectionRef = useRef<TextRange | null>(null);
  const [pendingSelection, setPendingSelection] = useState<TextRange | null>(null);
  const updatePendingSelection = useCallback((selection: TextRange | null) => {
    pendingSelectionRef.current = selection;
    setPendingSelection(selection);
  }, []);
  const pendingCaretRef = useRef<{ element: HTMLSpanElement; offset: number } | null>(null);
  const interactionRef = useRef(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const prevValueRef = useRef<RichTextDocument | null>(value);
  const lastEmittedDocumentRef = useRef(document);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const [hasActiveSelection, setHasActiveSelection] = useState(false);
  const [selectedBlockIndex, setSelectedBlockIndex] = useState<number | null>(null);
  const [showInsertLink, setShowInsertLink] = useState(false);
  const [insertLinkUrl, setInsertLinkUrl] = useState("");
  const [insertLinkText, setInsertLinkText] = useState("");
  const [showInsertImage, setShowInsertImage] = useState(false);
  const [insertImageAssetId, setInsertImageAssetId] = useState("");
  const [insertImageAlt, setInsertImageAlt] = useState("");

  useEffect(() => {
    if (!value) return;

    const valueChanged = !deepEqual(value, prevValueRef.current);
    prevValueRef.current = value;

    if (valueChanged && !deepEqual(value, document)) {
      pendingSelectionRef.current = null;
      interactionRef.current = false;
      setHasActiveSelection(false);
      lastEmittedDocumentRef.current = value;
      setDocument(value);
    }
  }, [value]);

  useEffect(() => {
    if (deepEqual(document, lastEmittedDocumentRef.current)) {
      return;
    }

    lastEmittedDocumentRef.current = document;
    onChangeRef.current(document);
  }, [document]);

  // Limpiar la selección cuando se hace clic fuera del editor o se pierde la selección.
  // Los botones de formato y los spans contentEditable están dentro del
  // editor, así que hacer clic en ellos no limpia la selección. Solo se
  // limpia cuando se hace clic fuera de todo el componente o la selección
  // del navegador se desplaza fuera del área editable.
  useEffect(() => {
    const doc = globalThis.document;
    if (doc && typeof doc.addEventListener === 'function') {
      const handleClickOutside = (event: MouseEvent) => {
        if (editorRef.current && !editorRef.current.contains(event.target as Node)) {
          pendingSelectionRef.current = null;
          interactionRef.current = false;
          setHasActiveSelection(false);
        }
      };

      const handleSelectionChange = () => {
        // Si el foco está dentro de este editor (ej. botón de formato),
        // no limpiar la selección: el usuario puede estar aplicando formato.
        if (
          editorRef.current &&
          editorRef.current.contains(doc.activeElement as Node)
        ) {
          return;
        }

        const selection = doc.getSelection();
        if (!selection || selection.rangeCount === 0) {
          pendingSelectionRef.current = null;
          interactionRef.current = false;
          setHasActiveSelection(false);
          return;
        }

        const range = selection.getRangeAt(0);
        const startContainer = range.startContainer as Node;
        if (
          !editorRef.current ||
          !editorRef.current.contains(startContainer as Node)
        ) {
          pendingSelectionRef.current = null;
          interactionRef.current = false;
          setHasActiveSelection(false);
        }
      };

      doc.addEventListener('mousedown', handleClickOutside);
      doc.addEventListener('selectionchange', handleSelectionChange);
      return () => {
        doc.removeEventListener('mousedown', handleClickOutside);
        doc.removeEventListener('selectionchange', handleSelectionChange);
      };
    }
    return undefined;
  }, []);

  // ============================================
  // RESTAURACIÓN DE CURSOR Y SELECCIÓN
  // ============================================

  // El ref de selección pendiente sobrevive a los re-renders de React sin dispararlos.
  // Se llena cuando el usuario selecciona texto y se vacía una vez que el DOM está
  // actualizado y el rango ha sido restaurado.
  useEffect(() => {
    const pendingCaret = pendingCaretRef.current;
    if (pendingCaret) {
      pendingCaretRef.current = null;
      const element = pendingCaret.element;
      if (element.isConnected) {
        try {
          const range = globalThis.document.createRange();
          const textNode =
            element.firstChild?.nodeType === Node.TEXT_NODE
              ? (element.firstChild as Text)
              : null;
          const maxOffset = textNode
            ? textNode.textContent?.length ?? 0
            : 0;
          if (textNode) {
            const offset = Math.min(pendingCaret.offset, maxOffset);
            range.setStart(textNode, offset);
          } else {
            range.setStart(element, 0);
          }
          range.collapse(true);
          const selection = globalThis.window.getSelection();
          if (selection) {
            selection.removeAllRanges();
            selection.addRange(range);
            if (
              globalThis.document.activeElement === element ||
              element.contains(globalThis.document.activeElement)
            ) {
              element.focus({ preventScroll: true });
            }
          }
        } catch (error) {
          console.warn(
            "[RichTextEditor] No se pudo restaurar el cursor:",
            error instanceof Error ? error.message : String(error),
          );
        }
      }
    }
    const pending = pendingSelectionRef.current;
    if (!pending) return;

    const startKey = pending.startItemIndex !== undefined
      ? `${pending.blockIndex}-${pending.startItemIndex}-${pending.startChildIndex}`
      : `${pending.blockIndex}-${pending.startChildIndex}`;
    const endKey = pending.endItemIndex !== undefined
      ? `${pending.blockIndex}-${pending.endItemIndex}-${pending.endChildIndex}`
      : `${pending.blockIndex}-${pending.endChildIndex}`;

    const startEntry = textNodeRefs.current.get(startKey);
    const endEntry = textNodeRefs.current.get(endKey);

    if (!startEntry?.element || !endEntry?.element) {
      pendingSelectionRef.current = null;
      interactionRef.current = false;
      return;
    }

    // Validar que los elementos sigan montados en el DOM
    if (!startEntry.element.isConnected || !endEntry.element.isConnected) {
      pendingSelectionRef.current = null;
      interactionRef.current = false;
      return;
    }

    try {
      const range = globalThis.document.createRange();

      // Obtener el nodo de texto dentro del elemento. Si no existe (nodo vacío),
      // no se puede restaurar el rango; salir sin dejar selección rota.
      const getFirstTextNode = (el: HTMLElement): Text | null => {
        const firstChild = el.firstChild;
        if (firstChild && firstChild.nodeType === Node.TEXT_NODE) {
          return firstChild as Text;
        }
        const textNode = Array.from(el.childNodes).find(
          (n) => n.nodeType === Node.TEXT_NODE,
        );
        return textNode ? (textNode as Text) : null;
      };

      const startTextNode = getFirstTextNode(startEntry.element);
      const endTextNode = getFirstTextNode(endEntry.element);

      if (!startTextNode || !endTextNode) {
        pendingSelectionRef.current = null;
        interactionRef.current = false;
        return;
      }

      range.setStart(startTextNode, pending.startOffset);
      range.setEnd(endTextNode, pending.endOffset);

      const selection = globalThis.window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);

        // Restaurar el foco únicamente si esta instancia originó la
        // interacción y ningún otro elemento tiene el foco activo.
        // Evita robar el foco a otra instancia del editor o a controles
        // externos cuando una selección pendiente está obsoleta.
        if (interactionRef.current) {
          const activeElement = globalThis.document.activeElement;
          const isNothingFocused =
            !activeElement || activeElement === globalThis.document.body;
          const isThisEditorFocused =
            startEntry.element === activeElement ||
            startEntry.element.contains(activeElement);

          if (isNothingFocused || isThisEditorFocused) {
            try {
              startEntry.element.focus({ preventScroll: true });
            } catch {
              // El foco no es crítico; la selección ya se restauró.
            }
          }
        }
      }
    } catch (error) {
      // Error explícito: no se pudo restaurar el rango. Limpiar el ref
      // para no intentar de nuevo en el siguiente render.
      pendingSelectionRef.current = null;
      interactionRef.current = false;
      console.warn(
        "[RichTextEditor] No se pudo restaurar la selección tras render:",
        error instanceof Error ? error.message : String(error),
      );
    }

    // La selección sigue siendo válida tras la restauración. Se conserva el
    // ref y el estado reactivo juntos (sin contradicciones) para que los
    // controles de formato sigan habilitados y el rango persista en el DOM,
    // permitiendo aplicar varios formatos sobre la misma selección.

  }, [document]);

  const t = useMemo(() => {
    const dictionaries: Record<string, Record<string, string>> = {
      es: {
        bold: "Negrita",
        italic: "Cursiva",
        underline: "Subrayado",
        orderedList: "Lista numerada",
        bulletList: "Lista con viñetas",
        link: "Enlace",
        image: "Imagen",
        alignLeft: "Alinear izquierda",
        alignCenter: "Alinear centro",
        alignRight: "Alinear derecha",
        h1: "Encabezado 1",
        h2: "Encabezado 2",
        h3: "Encabezado 3",
        font: "Fuente",
        size: "Tamaño",
        insertLink: "Insertar enlace",
        insertImage: "Insertar imagen",
        url: "URL",
        text: "Texto",
        alt: "Texto alternativo",
        assetId: "ID del activo",
        cancel: "Cancelar",
        insert: "Insertar",
        paragraph: "Párrafo",
        empty: "Escribe aquí...",
        errorInlineLimit: "Máximo 200 elementos por bloque",
        errorLinkLimit: "Máximo 100 enlaces por documento",
        errorImageLimit: "Máximo 50 imágenes por documento",
        errorTextLimit: "Máximo 50.000 caracteres totales",
        errorBlockLimit: "Máximo 500 bloques por documento",
      },
      en: {
        bold: "Bold",
        italic: "Italic",
        underline: "Underline",
        orderedList: "Ordered list",
        bulletList: "Bullet list",
        link: "Link",
        image: "Image",
        alignLeft: "Align left",
        alignCenter: "Align center",
        alignRight: "Align right",
        h1: "Heading 1",
        h2: "Heading 2",
        h3: "Heading 3",
        font: "Font",
        size: "Size",
        insertLink: "Insert link",
        insertImage: "Insert image",
        url: "URL",
        text: "Text",
        alt: "Alt text",
        assetId: "Asset ID",
        cancel: "Cancel",
        insert: "Insert",
        paragraph: "Paragraph",
        empty: "Write here...",
        errorInlineLimit: "Maximum 200 elements per block",
        errorLinkLimit: "Maximum 100 links per document",
        errorImageLimit: "Maximum 50 images per document",
        errorTextLimit: "Maximum 50,000 total characters",
        errorBlockLimit: "Maximum 500 blocks per document",
      },
      it: {
        bold: "Grassetto",
        italic: "Corsivo",
        underline: "Sottolineato",
        orderedList: "Elenco numerato",
        bulletList: "Elenco puntato",
        link: "Collegamento",
        image: "Immagine",
        alignLeft: "Allinea a sinistra",
        alignCenter: "Allinea al centro",
        alignRight: "Allinea a destra",
        h1: "Intestazione 1",
        h2: "Intestazione 2",
        h3: "Intestazione 3",
        font: "Carattere",
        size: "Dimensione",
        insertLink: "Inserisci collegamento",
        insertImage: "Inserisci immagine",
        url: "URL",
        text: "Testo",
        alt: "Testo alternativo",
        assetId: "ID risorsa",
        cancel: "Annulla",
        insert: "Inserisci",
        paragraph: "Paragrafo",
        empty: "Scrivi qui...",
        errorInlineLimit: "Massimo 200 elementi per blocco",
        errorLinkLimit: "Massimo 100 collegamenti per documento",
        errorImageLimit: "Massimo 50 immagini per documento",
        errorTextLimit: "Massimo 50.000 caratteri totali",
        errorBlockLimit: "Massimo 500 blocchi per documento",
      },
    };
    return dictionaries[locale] || dictionaries.es;
  }, [locale]);

  // ============================================
  // MANEJADORES DE BLOQUES
  // ============================================

  const addBlock = useCallback(
    (block: RichTextBlock) => {
      const validation = RichTextDocumentDraftSchema.safeParse({
        ...document,
        blocks: [...document.blocks, block],
      });
      if (!validation.success) return;

      setDocument((prev) => ({
        ...prev,
        blocks: [...prev.blocks, block],
      }));
    },
    [document],
  );

  const updateBlock = useCallback(
    (index: number, block: RichTextBlock) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        newBlocks[index] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  const removeBlock = useCallback((index: number) => {
    setDocument((prev) => {
      const newBlocks = [...prev.blocks];
      newBlocks.splice(index, 1);
      return { ...prev, blocks: newBlocks };
    });
  }, []);

  // ============================================
  // MANEJADORES DE CONTENIDO INLINE
  // ============================================

  const updateBlockChildren = useCallback(
    (blockIndex: number, children: RichTextInline[]) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const block = { ...newBlocks[blockIndex] };
        if ("children" in block) {
          block.children = children;
        }
        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  const updateListItems = useCallback(
    (blockIndex: number, items: RichTextParagraphBlock[]) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const block = { ...newBlocks[blockIndex] };
        if ("items" in block) {
          block.items = items;
        }
        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  const updateBlockFont = useCallback(
    (blockIndex: number, fontFamily: RichTextFontFamily) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const selectedBlock = newBlocks[blockIndex];
        if (!selectedBlock) return prev;
        const block = { ...selectedBlock };
        if ("fontFamily" in block) {
          block.fontFamily = fontFamily;
        }
        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  const updateBlockFontSize = useCallback(
    (blockIndex: number, fontSize: RichTextFontSize) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const selectedBlock = newBlocks[blockIndex];
        if (!selectedBlock) return prev;
        const block = { ...selectedBlock };
        if ("fontSize" in block) {
          block.fontSize = fontSize;
        }
        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  const updateBlockAlign = useCallback(
    (blockIndex: number, textAlign: RichTextAlign) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const selectedBlock = newBlocks[blockIndex];
        if (!selectedBlock) return prev;
        const block = { ...selectedBlock };
        if ("textAlign" in block) {
          block.textAlign = textAlign;
        }
        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  const addInlineToBlock = useCallback(
    (blockIndex: number, inline: RichTextInline) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const block = { ...newBlocks[blockIndex] };
        if ("children" in block) {
          const inlineCount = block.children.length;
          if (inlineCount >= RICH_DOCUMENT_LIMITS.maxInlineNodesPerBlock) {
            return prev;
          }
          block.children = [...block.children, inline];
        }
        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  const addItemToList = useCallback(
    (blockIndex: number) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const block = { ...newBlocks[blockIndex] };
        if ("items" in block) {
          if (block.items.length >= RICH_DOCUMENT_LIMITS.maxListItems) {
            return prev;
          }
          block.items = [
            ...block.items,
            {
              type: "paragraph",
              fontFamily: block.fontFamily,
              fontSize: block.fontSize,
              textAlign: block.textAlign,
              children: [],
            },
          ];
        }
        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  const removeItemFromList = useCallback(
    (blockIndex: number, itemIndex: number) => {
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const block = { ...newBlocks[blockIndex] };
        if ("items" in block) {
          block.items.splice(itemIndex, 1);
        }
        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    [],
  );

  // ============================================
  // FORMATO DE TEXTO POR RANGO DE SELECCIÓN
  // ============================================

  const toggleBold = useCallback(() => {
    const selection = pendingSelectionRef.current;
    if (!selection) return;
    const newBlocks = [...document.blocks];
    const { newBlocks: updatedBlocks, newRange } = applyFormatToRangeMulti(
      newBlocks,
      selection,
      "bold",
    );
    updatePendingSelection(newRange);
    setDocument({ ...document, blocks: updatedBlocks });
  }, [document, updatePendingSelection]);

  const toggleItalic = useCallback(() => {
    const selection = pendingSelectionRef.current;
    if (!selection) return;
    const newBlocks = [...document.blocks];
    const { newBlocks: updatedBlocks, newRange } = applyFormatToRangeMulti(
      newBlocks,
      selection,
      "italic",
    );
    updatePendingSelection(newRange);
    setDocument({ ...document, blocks: updatedBlocks });
  }, [document, updatePendingSelection]);

  const toggleUnderline = useCallback(() => {
    const selection = pendingSelectionRef.current;
    if (!selection) return;
    const newBlocks = [...document.blocks];
    const { newBlocks: updatedBlocks, newRange } = applyFormatToRangeMulti(
      newBlocks,
      selection,
      "underline",
    );
    updatePendingSelection(newRange);
    setDocument({ ...document, blocks: updatedBlocks });
  }, [document, updatePendingSelection]);

  // ============================================
  // CAPTURA DE SELECCIÓN REAL DEL NAVEGADOR
  // ============================================

  /**
   * Captura la selección real del navegador y la traduce a un rango de richDocument.
   * Camina desde el nodo de selección hacia arriba para encontrar el span
   * con data-block y data-child, luego calcula los offsets dentro del texto.
   */
  const handleTextSelect = useCallback(
    (e: React.SyntheticEvent<HTMLSpanElement>) => {
      const selection = globalThis.window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      const startContainer = range.startContainer as Node;
      const endContainer = range.endContainer as Node;

      // Obtener el offset de texto dentro de un contenedor.
      // Si el contenedor es un nodo de texto, usar el offset directamente.
      // Si es un elemento, buscar el primer nodo de texto hijo y usar offset 0.
      const getTextOffset = (container: Node, defaultOffset: number): number => {
        if (container.nodeType === Node.TEXT_NODE) {
          return defaultOffset;
        }
        if (container.nodeType === Node.ELEMENT_NODE) {
          const firstText = Array.from(container.childNodes).find(
            (n) => n.nodeType === Node.TEXT_NODE,
          );
          return firstText ? 0 : defaultOffset;
        }
        return defaultOffset;
      };

      // Encontrar el elemento que contiene startContainer (span o enlace)
      const findTextSpan = (node: Node): HTMLElement | null => {
        let current: Node | null = node;
        while (current && current !== globalThis.document.body) {
          if (
            current.nodeType === Node.ELEMENT_NODE &&
            (current as HTMLElement).dataset.block !== undefined &&
            (current as HTMLElement).dataset.child !== undefined
          ) {
            return current as HTMLElement;
          }
          current = current.parentNode;
        }
        return null;
      };

      const startSpan = findTextSpan(startContainer);
      const endSpan = findTextSpan(endContainer);

      if (!startSpan || !endSpan) return;

      const startBlockId = startSpan.dataset.block;
      const startChildId = startSpan.dataset.child;
      const endBlockId = endSpan.dataset.block;
      const endChildId = endSpan.dataset.child;
      const startItemId = startSpan.dataset.item;
      const endItemId = endSpan.dataset.item;
      const startLinkTextId = startSpan.dataset.linkTextIndex;
      const endLinkTextId = endSpan.dataset.linkTextIndex;

      if (!startBlockId || !startChildId || !endBlockId || !endChildId) return;

      const startBlockIndex = parseInt(startBlockId, 10);
      const startChildIndex = parseInt(startChildId, 10);
      const endBlockIndex = parseInt(endBlockId, 10);
      const endChildIndex = parseInt(endChildId, 10);
      const startItemIndex = startItemId ? parseInt(startItemId, 10) : undefined;
      const endItemIndex = endItemId ? parseInt(endItemId, 10) : undefined;
      const startLinkTextIndex = startLinkTextId ? parseInt(startLinkTextId, 10) : undefined;
      const endLinkTextIndex = endLinkTextId ? parseInt(endLinkTextId, 10) : undefined;

      // Calcular offsets dentro del nodo de texto, validando tipo de contenedor
      const startOffset = getTextOffset(startContainer, range.startOffset);
      const endOffset = getTextOffset(endContainer, range.endOffset);

      updatePendingSelection({
        blockIndex: startBlockIndex,
        endBlockIndex,
        startChildIndex,
        endChildIndex,
        startOffset,
        endOffset,
        startItemIndex,
        endItemIndex,
        startLinkTextIndex,
        endLinkTextIndex,
      });
      // Marcar que esta instancia originó la interacción actual.
      interactionRef.current = true;
      setHasActiveSelection(true);
    },
    [updatePendingSelection]
  );

  const captureCaret = useCallback((element: HTMLSpanElement) => {
    const selection = globalThis.window.getSelection();
    if (!selection || !selection.focusNode || !element.contains(selection.focusNode)) {
      return;
    }
    try {
      const range = globalThis.document.createRange();
      range.selectNodeContents(element);
      range.setEnd(selection.focusNode, selection.focusOffset);
      pendingCaretRef.current = {
        element,
        offset: range.toString().length,
      };
    } catch {
      // Si el navegador no permite calcular el rango, no se altera el cursor.
    }
  }, []);

  const updateChildText = useCallback(
    (
      blockIndex: number,
      childIndex: number,
      text: string,
      itemIndex?: number,
      linkTextIndex?: number,
    ) => {
      pendingSelectionRef.current = null;
      interactionRef.current = false;
      setHasActiveSelection(false);
      setDocument((prev) => {
        const newBlocks = [...prev.blocks];
        const block = { ...newBlocks[blockIndex] };

        if (itemIndex !== undefined && "items" in block) {
          const items = [...block.items];
          const item = { ...items[itemIndex] };
          const children = [...item.children];
          const child = children[childIndex];

          if (child?.type === "text") {
            children[childIndex] = {
              ...child,
              text,
            };
          } else if (children.length === 0 && childIndex === 0) {
            children.push({ type: "text", text });
          }

          item.children = children;
          items[itemIndex] = item;
          block.items = items;
        } else if ("children" in block) {
          const children = [...block.children];
          const child = children[childIndex];

          if (child?.type === "text") {
            children[childIndex] = { ...child, text };
          } else if (
            child?.type === "link" &&
            linkTextIndex !== undefined
          ) {
            const linkChildren = [...child.children];
            const linkText = linkChildren[linkTextIndex];

            if (linkText) {
              linkChildren[linkTextIndex] = { ...linkText, text };
              children[childIndex] = { ...child, children: linkChildren };
            }
          } else if (children.length === 0 && childIndex === 0) {
            children.push({ type: "text", text });
          }

          block.children = children;
        }

        newBlocks[blockIndex] = block;
        return { ...prev, blocks: newBlocks };
      });
    },
    []
  );

  const handlePaste = useCallback(
    (
      e: React.ClipboardEvent,
      blockIndex: number,
      childIndex: number,
      itemIndex?: number,
      linkTextIndex?: number,
    ) => {
      e.preventDefault();
      const text = e.clipboardData.getData("text/plain");
      if (!text) return;
      const element = e.currentTarget as HTMLSpanElement;
      const currentText = element.textContent ?? "";
      const selection = globalThis.window.getSelection();
      let startOffset = currentText.length;
      let endOffset = currentText.length;
      if (
        selection?.rangeCount &&
        selection.anchorNode &&
        selection.focusNode &&
        element.contains(selection.anchorNode) &&
        element.contains(selection.focusNode)
      ) {
        try {
          const range = globalThis.document.createRange();
          range.selectNodeContents(element);
          range.setEnd(selection.anchorNode, selection.anchorOffset);
          startOffset = range.toString().length;
          const endRange = globalThis.document.createRange();
          endRange.selectNodeContents(element);
          endRange.setEnd(selection.focusNode, selection.focusOffset);
          endOffset = endRange.toString().length;
          if (startOffset > endOffset) {
            [startOffset, endOffset] = [endOffset, startOffset];
          }
        } catch {
          startOffset = currentText.length;
          endOffset = currentText.length;
        }
      }
      const nextText =
        currentText.slice(0, startOffset) +
        text +
        currentText.slice(endOffset);
      pendingCaretRef.current = {
        element,
        offset: startOffset + text.length,
      };
      pendingSelectionRef.current = null;
      interactionRef.current = false;
      setHasActiveSelection(false);
      updateChildText(
        blockIndex,
        childIndex,
        nextText,
        itemIndex,
        linkTextIndex,
      );
    },
    [updateChildText],
  );

  // ============================================
  // LÍMITE DE TEXTO TOTAL
  // ============================================

  const totalTextChars = document.blocks.reduce((acc, block) => {
    if ("children" in block) {
      return acc + block.children.reduce((c, inline) => c + (inline.type === "text" ? inline.text.length : 0), 0);
    }
    return acc;
  }, 0);

  const canAddText = totalTextChars < RICH_DOCUMENT_LIMITS.maxTotalTextChars;

  // ============================================
  // MAPES DE ESTILOS
  // ============================================

  const fontFamilyMap = useMemo(() => {
    const map: Record<string, string> = {
      inter: "'Inter', system-ui, -apple-system, sans-serif",
      roboto: "'Roboto', system-ui, -apple-system, sans-serif",
      "open-sans": "'Open Sans', system-ui, -apple-system, sans-serif",
      montserrat: "'Montserrat', system-ui, -apple-system, sans-serif",
      lato: "'Lato', system-ui, -apple-system, sans-serif",
      "source-sans": "'Source Sans Pro', system-ui, -apple-system, sans-serif",
      poppins: "'Poppins', system-ui, -apple-system, sans-serif",
    };
    return map;
  }, []);

  const fontSizeMap = useMemo(() => {
    const map: Record<number, string> = {
      12: "12px", 14: "14px", 16: "16px", 18: "18px", 20: "20px", 24: "24px", 32: "32px",
    };
    return map;
  }, []);

  const alignMap = useMemo(() => {
    const map: Record<string, string> = {
      left: "left", center: "center", right: "right",
    };
    return map;
  }, []);

  const handleChange = useCallback(() => {
    onChange(document);
  }, [document, onChange]);

  const selectedBlock =
    selectedBlockIndex === null ? undefined : document.blocks[selectedBlockIndex];

  return (
    <div ref={editorRef} className={`rounded-lg ${className}`}>
      {/* Barra de herramientas de formato */}
      <div className="flex flex-wrap gap-2 p-2 border-b border-white/10 bg-white/[0.025]">
        <button
          type="button"
          onClick={() => addBlock(createParagraph())}
          className="min-h-8 px-2 py-1 rounded text-xs text-white/70 hover:bg-white/10"
          title={t.paragraph}
        >
          {t.paragraph}
        </button>
        <button
          type="button"
          onClick={() => addBlock(createHeading("heading-1"))}
          className="min-h-8 px-2 py-1 rounded text-xs text-white/70 hover:bg-white/10"
          title={t.h1}
        >
          H1
        </button>
        <button
          type="button"
          onClick={() => addBlock(createHeading("heading-2"))}
          className="min-h-8 px-2 py-1 rounded text-xs text-white/70 hover:bg-white/10"
          title={t.h2}
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => addBlock(createHeading("heading-3"))}
          className="min-h-8 px-2 py-1 rounded text-xs text-white/70 hover:bg-white/10"
          title={t.h3}
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => addBlock(createList(true))}
          className="min-h-8 px-2 py-1 rounded text-xs text-white/70 hover:bg-white/10"
          title={t.orderedList}
        >
          <ListOrdered size={14} />
        </button>
        <button
          type="button"
          onClick={() => addBlock(createList(false))}
          className="min-h-8 px-2 py-1 rounded text-xs text-white/70 hover:bg-white/10"
          title={t.bulletList}
        >
          <List size={14} />
        </button>
        <select
          value={selectedBlock?.fontFamily ?? ""}
          onChange={(e) => {
            const font = e.target.value as RichTextFontFamily;
            if (selectedBlockIndex !== null && selectedBlock && font) {
              updateBlockFont(selectedBlockIndex, font);
            }
          }}
          className="min-h-8 rounded bg-white/5 px-2 text-xs text-white border border-white/10"
          title={t.font}
        >
          <option value="">{t.font}</option>
          {FONT_FAMILY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          value={selectedBlock?.fontSize === undefined ? "" : String(selectedBlock.fontSize)}
          onChange={(e) => {
            const size = e.target.value as unknown as RichTextFontSize;
            if (selectedBlockIndex !== null && selectedBlock && size) {
              updateBlockFontSize(selectedBlockIndex, size);
            }
          }}
          className="min-h-8 rounded bg-white/5 px-2 text-xs text-white border border-white/10"
          title={t.size}
        >
          <option value="">{t.size}</option>
          {FONT_SIZE_OPTIONS.map((opt) => (
            <option key={opt.value} value={String(opt.value)}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={toggleBold}
          className={`min-h-6 px-1.5 rounded text-xs ${hasActiveSelection ? "bg-[#6000CF]" : "text-white/60 hover:bg-white/10"}`}
          title={t.bold}
          disabled={!hasActiveSelection}
        >
          <Bold size={10} />
        </button>
        <button
          type="button"
          onClick={toggleItalic}
          className={`min-h-6 px-1.5 rounded text-xs ${hasActiveSelection ? "bg-[#6000CF]" : "text-white/60 hover:bg-white/10"}`}
          title={t.italic}
          disabled={!hasActiveSelection}
        >
          <Italic size={10} />
        </button>
        <button
          type="button"
          onClick={toggleUnderline}
          className={`min-h-6 px-1.5 rounded text-xs ${hasActiveSelection ? "bg-[#6000CF]" : "text-white/60 hover:bg-white/10"}`}
          title={t.underline}
          disabled={!hasActiveSelection}
        >
          <Underline size={10} />
        </button>
        <button
          type="button"
          onClick={() => setShowInsertLink(true)}
          className="min-h-8 px-2 py-1 rounded text-xs text-white/70 hover:bg-white/10"
          title={t.insertLink}
        >
          <Link size={14} />
        </button>
        <button
          type="button"
          onClick={() => setShowInsertImage(true)}
          className="min-h-8 px-2 py-1 rounded text-xs text-white/70 hover:bg-white/10"
          title={t.insertImage}
        >
          <ImageIcon size={14} />
        </button>
      </div>

      {/* Área de edición */}
      <div className="rich-text-message-area">
        {document.blocks.length === 0 && (
          <div className="flex h-full items-center justify-center text-xs text-white/30">
            {placeholder || t.empty}
          </div>
        )}

        {document.blocks.map((block, blockIndex) => {
          const isSelected = selectedBlockIndex === blockIndex;
          const editableChildren: RichTextInline[] =
            "children" in block
              ? block.children.length > 0
                ? block.children
                : [{ type: "text", text: "" }]
              : [];
          const style = {
            fontFamily: fontFamilyMap[block.fontFamily] || fontFamilyMap.inter,
            fontSize: fontSizeMap[block.fontSize] || fontSizeMap[16],
            textAlign: alignMap[block.textAlign] || alignMap.left,
          } as React.CSSProperties;

          return (
            <div
              key={`block-${blockIndex}`}
              className="mb-4 rounded-lg border border-white/10 p-2 bg-white/5 transition hover:border-white/20"
              onClick={() => setSelectedBlockIndex(blockIndex)}
            >
              <div className="flex items-center gap-2 mb-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeBlock(blockIndex);
                  }}
                  className="min-h-6 px-1 py-0.5 rounded text-[10px] text-red-400/70 hover:bg-red-400/10"
                  title="Eliminar bloque"
                >
                  <X size={12} />
                </button>
                <span
                  className="text-[10px] font-medium text-white/40"
                  style={style}
                >
                  {block.type === "heading-1" ? t.h1 :
                   block.type === "heading-2" ? t.h2 :
                   block.type === "heading-3" ? t.h3 :
                   block.type === "list-ordered" ? t.orderedList :
                   block.type === "list-bulleted" ? t.bulletList :
                   block.type === "image" ? t.image :
                   t.paragraph}
                </span>
              </div>

              {block.type === "image" && (
                <div className="flex items-center justify-center mb-2">
                  <span className="text-xs text-white/50">
                    [Imagen: {block.alt || "Sin alt text"}]
                  </span>
                </div>
              )}

              {("children" in block) && (
                <div
                  key={`block-${blockIndex}-children`}
                  className="whitespace-pre-wrap break-words"
                  style={style}
                >
                  {editableChildren.map((child, childIndex) => {
                    if (child.type === "text") {
                      const pending = pendingSelection;
                      const isSelectedRange = pending
                        ? pending.blockIndex === blockIndex &&
                          pending.startItemIndex === undefined &&
                          childIndex >= pending.startChildIndex &&
                          childIndex <= pending.endChildIndex &&
                          !(
                            (pending.startChildIndex === childIndex &&
                              pending.startOffset >= child.text.length) ||
                            (pending.endChildIndex === childIndex &&
                              pending.endOffset <= 0)
                          )
                        : false;
                      return (
                        <span
                          key={`child-${blockIndex}-${childIndex}`}
                          className="rich-text-editable"
                          ref={(el) => {
                            if (el) {
                              textNodeRefs.current.set(`${blockIndex}-${childIndex}`, {
                                blockIndex,
                                childIndex,
                                itemIndex: undefined,
                                element: el as HTMLSpanElement,
                              });
                            } else {
                              textNodeRefs.current.delete(`${blockIndex}-${childIndex}`);
                            }
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            pendingSelectionRef.current = {
                              blockIndex,
                              endBlockIndex: blockIndex,
                              startChildIndex: childIndex,
                              endChildIndex: childIndex,
                              startOffset: 0,
                              endOffset: child.text.length,
                              startItemIndex: undefined,
                              endItemIndex: undefined,
                            };
                            interactionRef.current = true;
                            setHasActiveSelection(true);
                          }}
                          onSelect={handleTextSelect}
                          onInput={(e) => {
                            captureCaret(e.currentTarget);
                            updateChildText(
                              blockIndex,
                              childIndex,
                              e.currentTarget.textContent ?? ""
                            );
                          }}
                          onPaste={(e) =>
                            handlePaste(e, blockIndex, childIndex)
                          }
                          contentEditable={true}
                          suppressContentEditableWarning={true}
                          data-block={blockIndex}
                          data-child={childIndex}
                          data-placeholder={
                            child.text.length === 0
                              ? placeholder || t.empty
                              : undefined
                          }
                          data-empty={child.text.length === 0 ? "true" : undefined}
                          data-selected={isSelectedRange ? "true" : undefined}
                        >
                          {child.text}
                        </span>
                      );
                    }
                    if (child.type === "link") {
                      const pending = pendingSelection;
                      const isLinkSelected = pending
                        ? pending.blockIndex === blockIndex &&
                          pending.startChildIndex === childIndex &&
                          pending.endChildIndex === childIndex &&
                          pending.startLinkTextIndex !== undefined &&
                          pending.endLinkTextIndex !== undefined
                        : false;
                      return (
                        <a
                          key={`link-${blockIndex}-${childIndex}`}
                          href={child.href}
                          className="text-[#6000CF] underline"
                          target="_blank"
                          rel="noopener noreferrer"
                          data-block={blockIndex}
                          data-child={childIndex}
                          data-item={undefined}
                        >
                          {child.children.map((c, ci) => {
                            if (c.type !== "text") return null;
                            const isSelectedLinkText = isLinkSelected
                              ? ci >= (pending?.startLinkTextIndex ?? 0) &&
                                ci <=
                                  (pending?.endLinkTextIndex ?? ci)
                              : false;
                            return (
                              <span
                                key={`link-child-${blockIndex}-${childIndex}-${ci}`}
                                className="rich-text-editable"
                                ref={(el) => {
                                  if (el) {
                                    textNodeRefs.current.set(
                                      `${blockIndex}-${childIndex}-link-${ci}`,
                                      {
                                        blockIndex,
                                        childIndex,
                                        itemIndex: undefined,
                                        element: el as HTMLSpanElement,
                                      },
                                    );
                                  } else {
                                    textNodeRefs.current.delete(
                                      `${blockIndex}-${childIndex}-link-${ci}`,
                                    );
                                  }
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  pendingSelectionRef.current = {
                                    blockIndex,
                                    endBlockIndex: blockIndex,
                                    startChildIndex: childIndex,
                                    endChildIndex: childIndex,
                                    startOffset: 0,
                                    endOffset: c.text.length,
                                    startItemIndex: undefined,
                                    endItemIndex: undefined,
                                    startLinkTextIndex: ci,
                                    endLinkTextIndex: ci,
                                  };
                                  interactionRef.current = true;
                                  setHasActiveSelection(true);
                                }}
                                onSelect={handleTextSelect}
                                onInput={(e) => {
                                  captureCaret(e.currentTarget);
                                  updateChildText(
                                    blockIndex,
                                    childIndex,
                                    e.currentTarget.textContent ?? "",
                                    undefined,
                                    ci,
                                  );
                                }}
                                onPaste={(e) =>
                                  handlePaste(
                                    e,
                                    blockIndex,
                                    childIndex,
                                    undefined,
                                    ci,
                                  )
                                }
                                contentEditable={true}
                                suppressContentEditableWarning={true}
                                data-block={blockIndex}
                                data-child={childIndex}
                                data-link-text-index={ci}
                                data-placeholder={
                                  c.text.length === 0
                                    ? placeholder || t.empty
                                    : undefined
                                }
                                data-empty={c.text.length === 0 ? "true" : undefined}
                                data-selected={
                                  isSelectedLinkText ? "true" : undefined
                                }
                              >
                                {c.text}
                              </span>
                            );
                          })}
                        </a>
                      );
                    }
                    return null;
                  })}
                </div>
              )}

              {("items" in block) && (
                <div className="space-y-1 ml-4">
                  {block.items.map((item, itemIndex) => {
                    const editableListChildren: RichTextInline[] =
                      item.children.length > 0
                        ? item.children
                        : [{ type: "text", text: "" }];

                    return (
                    <div
                      key={`list-item-${blockIndex}-${itemIndex}`}
                      className="whitespace-pre-wrap break-words"
                      style={style}
                    >
                      {editableListChildren.map((child, childIndex) => {
                        if (child.type !== "text") return null;
                        const pending = pendingSelection;
                        const isSelectedRange = pending
                          ? pending.blockIndex === blockIndex &&
                            pending.startItemIndex !== undefined &&
                            pending.endItemIndex !== undefined &&
                            (
                              // Misma ítem: inicio y fin en la misma ítem
                              (pending.startItemIndex === itemIndex &&
                                pending.endItemIndex === itemIndex &&
                                childIndex >= pending.startChildIndex &&
                                childIndex <= pending.endChildIndex) ||
                              // Ítem de inicio
                              (itemIndex === pending.startItemIndex &&
                                childIndex >= pending.startChildIndex) ||
                              // Ítem de fin
                              (itemIndex === pending.endItemIndex &&
                                childIndex <= pending.endChildIndex) ||
                              // Ítems intermedios (todos los niños seleccionados)
                              (itemIndex > pending.startItemIndex &&
                                itemIndex < pending.endItemIndex)
                            ) &&
                            !(
                              (pending.startChildIndex === childIndex &&
                                pending.startOffset >= child.text.length) ||
                              (pending.endChildIndex === childIndex &&
                                pending.endOffset <= 0)
                            )
                          : false;
                        return (
                          <span
                            key={`list-child-${blockIndex}-${itemIndex}-${childIndex}`}
                          className="rich-text-editable"
                          ref={(el) => {
                            if (el) {
                              textNodeRefs.current.set(`${blockIndex}-${itemIndex}-${childIndex}`, {
                                blockIndex,
                                childIndex,
                                itemIndex,
                                element: el as HTMLSpanElement,
                              });
                            } else {
                              textNodeRefs.current.delete(`${blockIndex}-${itemIndex}-${childIndex}`);
                            }
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            pendingSelectionRef.current = {
                              blockIndex,
                              endBlockIndex: blockIndex,
                              startChildIndex: childIndex,
                              endChildIndex: childIndex,
                              startOffset: 0,
                              endOffset: child.text.length,
                              startItemIndex: itemIndex,
                              endItemIndex: itemIndex,
                            };
                            interactionRef.current = true;
                            setHasActiveSelection(true);
                          }}
                          onInput={(e) => {
                            captureCaret(e.currentTarget);
                            updateChildText(
                              blockIndex,
                              childIndex,
                              e.currentTarget.textContent ?? "",
                              itemIndex,
                            );
                          }}
                          onPaste={(e) =>
                            handlePaste(e, blockIndex, childIndex, itemIndex)
                          }
                          contentEditable={true}
                          suppressContentEditableWarning={true}
                          data-block={blockIndex}
                          data-child={childIndex}
                          data-item={itemIndex}
                          data-placeholder={
                            child.text.length === 0
                              ? placeholder || t.empty
                              : undefined
                          }
                          data-empty={child.text.length === 0 ? "true" : undefined}
                          data-selected={isSelectedRange ? "true" : undefined}
                          >
                            {child.text}
                          </span>
                        );
                      })}
                    </div>
                    );
                  })}
                </div>
              )}

            </div>
          );
        })}
      </div>

      {/* Diálogo insertar enlace */}
      {showInsertLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-[#030011] rounded-lg p-4 border border-white/10 w-96">
            <h3 className="text-sm font-medium text-white mb-3">{t.insertLink}</h3>
            <div className="space-y-2">
              <label className="text-xs text-white/60">{t.url}</label>
              <input
                type="url"
                value={insertLinkUrl}
                onChange={(e) => setInsertLinkUrl((e.target as HTMLInputElement).value)}
                className="w-full rounded bg-white/5 px-2 py-1 text-sm text-white border border-white/10"
                placeholder="https://..."
              />
              <label className="text-xs text-white/60">{t.text}</label>
              <input
                type="text"
                value={insertLinkText}
                onChange={(e) => setInsertLinkText((e.target as HTMLInputElement).value)}
                className="w-full rounded bg-white/5 px-2 py-1 text-sm text-white border border-white/10"
                placeholder={t.text}
              />
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setShowInsertLink(false)}
                className="min-h-8 px-3 rounded text-xs text-white/60 hover:bg-white/10"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!insertLinkUrl || !insertLinkText) return;
                  const linkInline: RichTextInlineLink = {
                    type: "link",
                    href: insertLinkUrl,
                    children: [{ type: "text", text: insertLinkText }],
                  };
                  if (selectedBlockIndex !== null && selectedBlock && "children" in selectedBlock) {
                    const block = selectedBlock;
                    const childCount = block.children.length;
                    if (childCount < RICH_DOCUMENT_LIMITS.maxInlineNodesPerBlock) {
                      updateBlockChildren(selectedBlockIndex, [
                        ...block.children,
                        linkInline,
                      ]);
                    }
                  } else {
                    addBlock(createParagraph());
                    const lastIndex = document.blocks.length - 1;
                    const lastBlock = document.blocks[lastIndex];
                    if ("children" in lastBlock) {
                      updateBlockChildren(lastIndex, [
                        ...lastBlock.children,
                        linkInline,
                      ]);
                    }
                  }
                  setShowInsertLink(false);
                  setInsertLinkUrl("");
                  setInsertLinkText("");
                }}
                className="min-h-8 px-3 rounded bg-[#6000CF] px-3 py-1 text-xs text-white hover:bg-[#7000ff]"
              >
                {t.insert}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Diálogo insertar imagen */}
      {showInsertImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-[#030011] rounded-lg p-4 border border-white/10 w-96">
            <h3 className="text-sm font-medium text-white mb-3">{t.insertImage}</h3>
            <div className="space-y-2">
              <label className="text-xs text-white/60">{t.assetId}</label>
              <input
                type="text"
                value={insertImageAssetId}
                onChange={(e) => setInsertImageAssetId((e.target as HTMLInputElement).value)}
                className="w-full rounded bg-white/5 px-2 py-1 text-sm text-white border border-white/10"
                placeholder="ID del activo de marketing"
              />
              <label className="text-xs text-white/60">{t.alt}</label>
              <input
                type="text"
                value={insertImageAlt}
                onChange={(e) => setInsertImageAlt((e.target as HTMLInputElement).value)}
                className="w-full rounded bg-white/5 px-2 py-1 text-sm text-white border border-white/10"
                placeholder={t.alt}
              />
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setShowInsertImage(false)}
                className="min-h-8 px-3 rounded text-xs text-white/60 hover:bg-white/10"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!insertImageAssetId) return;
                  addBlock(createImageBlock(insertImageAssetId, insertImageAlt));
                  setShowInsertImage(false);
                  setInsertImageAssetId("");
                  setInsertImageAlt("");
                }}
                className="min-h-8 px-3 rounded bg-[#6000CF] px-3 py-1 text-xs text-white hover:bg-[#7000ff]"
              >
                {t.insert}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Advertencias de límites */}
      {totalTextChars >= RICH_DOCUMENT_LIMITS.maxTotalTextChars && (
        <p className="text-[10px] text-red-400 mt-1 px-2">
          {t.errorTextLimit}
        </p>
      )}
      {document.blocks.length >= RICH_DOCUMENT_LIMITS.maxBlocks && (
        <p className="text-[10px] text-red-400 mt-1 px-2">
          {t.errorBlockLimit}
        </p>
      )}

      <input
        type="hidden"
        value={JSON.stringify(document)}
        onChange={(e) => {
          try {
            const parsed = JSON.parse((e.target as HTMLInputElement).value);
            onChange(parsed as RichTextDocument);
          } catch {
            // Ignorar parse errors
          }
        }}
      />
    </div>
  );
}
