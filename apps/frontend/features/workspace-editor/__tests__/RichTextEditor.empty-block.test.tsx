import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { useState } from "react";

import type { RichTextDocument } from "@/features/campaigns/types/rich-document.types";
import RichTextEditor from "../components/RichTextEditor";

const emptyParagraphDocument: RichTextDocument = {
  type: "document",
  version: 1,
  blocks: [
    {
      type: "paragraph",
      fontFamily: "inter",
      fontSize: 16,
      textAlign: "left",
      children: [],
    },
  ],
};

describe("RichTextEditor empty writing areas", () => {
  it("shows a clear editable message area and accepts the first typed text", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <RichTextEditor
        value={emptyParagraphDocument}
        onChange={onChange}
        placeholder="Escribe el mensaje..."
      />
    );
    const editable = container.querySelector<HTMLElement>('[contenteditable="true"]');
    const writingArea = container.querySelector<HTMLElement>(".rich-text-message-area");

    expect(editable).toHaveAttribute("data-placeholder", "Escribe el mensaje...");
    expect(editable).toHaveAttribute("data-empty", "true");
    expect(editable).toHaveClass("rich-text-editable");
    expect(writingArea).toContainElement(editable);

    editable!.textContent = "Mensaje nuevo";
    fireEvent.input(editable!);

    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          blocks: [
            expect.objectContaining({
              children: [
                expect.objectContaining({ text: "Mensaje nuevo" }),
              ],
            }),
          ],
        })
      );
    });
  });

  it("allows entering text in an empty list item", async () => {
    const onChange = vi.fn();
    const value: RichTextDocument = {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "list-bulleted",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          items: [
            {
              type: "paragraph",
              fontFamily: "inter",
              fontSize: 16,
              textAlign: "left",
              children: [],
            },
          ],
        },
      ],
    };
    const { container } = render(
      <RichTextEditor value={value} onChange={onChange} />
    );
    const editable = container.querySelector<HTMLElement>('[contenteditable="true"]');

    expect(editable).not.toBeNull();
    editable!.textContent = "Elemento de lista";
    fireEvent.input(editable!);

    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          blocks: [
            expect.objectContaining({
              items: [
                expect.objectContaining({
                  children: [
                    expect.objectContaining({ text: "Elemento de lista" }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    });
  });

  it("does not emit changes just because the parent callback changes identity", () => {
    const onChange = vi.fn();

    function ParentWithInlineCallback() {
      const [, setParentRender] = useState(0);

      return (
        <>
          <button onClick={() => setParentRender((count) => count + 1)}>
            Rerender parent
          </button>
          <RichTextEditor
            value={emptyParagraphDocument}
            onChange={(document) => {
              onChange(document);
              setParentRender((count) => count + 1);
            }}
          />
        </>
      );
    }

    const { getByRole } = render(<ParentWithInlineCallback />);
    fireEvent.click(getByRole("button", { name: "Rerender parent" }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it("keeps the toolbar safe when an external update removes the selected block", async () => {
    const populatedDocument: RichTextDocument = {
      ...emptyParagraphDocument,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [{ type: "text", text: "Contenido" }],
        },
      ],
    };

    function ParentWithExternalUpdate() {
      const [value, setValue] = useState(populatedDocument);

      return (
        <>
          <button
            onClick={() =>
              setValue({ ...emptyParagraphDocument, blocks: [] })
            }
          >
            Remove selected block
          </button>
          <RichTextEditor value={value} onChange={vi.fn()} />
        </>
      );
    }

    const { container, getByRole } = render(<ParentWithExternalUpdate />);
    const block = container.querySelector(".rich-text-message-area > div");

    expect(block).not.toBeNull();
    fireEvent.click(block!);
    fireEvent.click(
      getByRole("button", { name: "Remove selected block" })
    );

    await waitFor(() => {
      expect(
        container.querySelector<HTMLElement>('[contenteditable="true"]')
      ).toBeNull();
    });
  });
});
