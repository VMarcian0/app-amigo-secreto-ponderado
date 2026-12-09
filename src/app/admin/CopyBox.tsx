"use client";

import { useRef, useState } from "react";

/** Caixa de texto somente leitura com botão "Copiar". */
export default function CopyBox({ text, rows }: { text: string; rows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ref.current?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div>
      <textarea
        ref={ref}
        className="mono"
        readOnly
        value={text}
        rows={rows ?? Math.min(18, text.split("\n").length + 1)}
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="row">
        <button type="button" onClick={copy}>{copied ? "Copiado! ✓" : "Copiar"}</button>
      </div>
    </div>
  );
}
