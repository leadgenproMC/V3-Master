import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { useState } from "react";

import type { FlowNode } from "@/features/campaigns/types/campaign-flow.types";
import type { FlowNodeUpdate } from "../types/flow.types";
import NodeEditor from "../components/NodeEditor";

const dictionary = {
  terms: "Términos",
  privacy: "Privacidad",
  placeholderTerms: "Escribe términos...",
  placeholderPrivacy: "URL de privacidad...",
  socialPlatformWarning: "Revisa el contenido antes de publicar.",
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("NodeEditor WhatsApp message", () => {
  it("saves typed content to the rich document and legacy message without confirmation", async () => {
    const node: FlowNode = {
      id: "whatsapp-1",
      type: "whatsapp",
      label: "WhatsApp",
      x: 0,
      y: 0,
      config: {
        message: "Mensaje inicial",
        richDocument: {
          type: "document",
          version: 1,
          blocks: [
            {
              type: "paragraph",
              fontFamily: "inter",
              fontSize: 16,
              textAlign: "left",
              children: [{ type: "text", text: "Mensaje inicial" }],
            },
          ],
        },
      },
      connections: {},
    };
    const onUpdate = vi.fn();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          ok: true,
          assets: [],
          brand: {},
          channels: [],
        }),
      })
    );

    const { container } = render(
      <NodeEditor
        node={node}
        onUpdate={onUpdate}
        onDelete={vi.fn()}
        dictionary={dictionary}
      />
    );

    const editable = container.querySelector('[contenteditable="true"]');
    expect(editable).not.toBeNull();
    editable!.textContent = "Mensaje actualizado";
    fireEvent.input(editable!);

    await waitFor(() => {
      expect(onUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "whatsapp",
          config: expect.objectContaining({
            message: "Mensaje actualizado",
            richDocument: expect.objectContaining({
              blocks: [
                expect.objectContaining({
                  children: [
                    expect.objectContaining({
                      text: "Mensaje actualizado",
                    }),
                  ],
                }),
              ],
            }),
          }),
        })
      );
    });

    expect(confirm).not.toHaveBeenCalled();
  });

  it("does not enter an update loop when a controlled node uses its legacy message", async () => {
    const node: FlowNode = {
      id: "whatsapp-legacy",
      type: "whatsapp",
      label: "WhatsApp",
      x: 0,
      y: 0,
      config: { message: "Mensaje inicial" },
      connections: {},
    };
    const onUpdate = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        ok: true,
        assets: [],
        brand: {},
        channels: [],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    function ControlledNodeEditor() {
      const [currentNode, setCurrentNode] = useState(node);

      const handleUpdate = (update: FlowNodeUpdate) => {
        onUpdate(update);
        if ("type" in update && update.type === "whatsapp") {
          setCurrentNode((previous) => {
            if (previous.type !== "whatsapp") {
              return previous;
            }
          
            return {
              ...previous,
              config: update.config,
            };
          });
        }
      };

      return (
        <NodeEditor
          node={currentNode}
          onUpdate={handleUpdate}
          onDelete={vi.fn()}
          dictionary={dictionary}
        />
      );
    }

    const { container } = render(<ControlledNodeEditor />);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(container.querySelector(".rich-text-message-area")).not.toBeNull();
    expect(onUpdate).not.toHaveBeenCalled();
  });
});
