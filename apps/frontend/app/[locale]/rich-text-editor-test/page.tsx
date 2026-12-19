"use client";

import { useState } from "react";
import RichTextEditor from "@/features/workspace-editor/components/RichTextEditor";
import type { RichTextDocument } from "@/features/campaigns/types/rich-document.types";

const initialDoc: RichTextDocument = {
  type: "document",
  version: 1,
  blocks: [
    {
      type: "paragraph",
      fontFamily: "inter",
      fontSize: 16,
      textAlign: "left",
      children: [{ type: "text", text: "Primer párrafo" }],
    },
    {
      type: "paragraph",
      fontFamily: "inter",
      fontSize: 16,
      textAlign: "left",
      children: [{ type: "text", text: "Segundo párrafo" }],
    },
  ],
};

export default function RichTextEditorTestPage() {
  const [doc, setDoc] = useState<RichTextDocument>(initialDoc);

  return (
    <div className="p-4 max-w-4xl mx-auto text-white">
      <h1 className="text-2xl font-bold mb-4">RichTextEditor Test</h1>
      
      <div className="mb-4 border border-white/10 p-4 bg-white/5">
        <h2 className="text-lg font-semibold mb-2">Editor A</h2>
        <RichTextEditor
          value={doc}
          onChange={(d) => setDoc(d)}
          locale="es"
          placeholder="Escribe aquí..."
        />
      </div>

      <div className="mb-4 border border-white/10 p-4 bg-white/5">
        <h2 className="text-lg font-semibold mb-2">Editor B</h2>
        <RichTextEditor
          value={initialDoc}
          onChange={() => {}}
          locale="es"
          placeholder="Escribe aquí..."
        />
      </div>

      <div className="mt-4 border border-white/10 p-4 bg-white/5">
        <h2 className="text-lg font-semibold mb-2">Documento JSON</h2>
        <pre className="text-xs text-zinc-400 overflow-auto max-h-64">{JSON.stringify(doc, null, 2)}</pre>
      </div>
    </div>
  );
}
