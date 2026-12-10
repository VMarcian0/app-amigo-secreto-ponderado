"use client";

import { useState } from "react";
import { credentialsText, type CredentialInfo } from "@/lib/credentials-text";

/** Um bloco por pessoa: mensagem pronta para o WhatsApp e botão Copiar. */
export default function CredentialCard({ credential, siteUrl }: { credential: CredentialInfo; siteUrl: string }) {
  const [copied, setCopied] = useState(false);
  const text = credentialsText(credential, siteUrl);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Navegadores antigos / sem permissão: copia via textarea temporário.
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopied(true);
  }

  return (
    <div className={`credential${copied ? " copied" : ""}`}>
      <div className="row credential-head">
        <strong>{credential.displayName}</strong>
        <button type="button" className={copied ? "secondary" : ""} onClick={copy}>
          {copied ? "Copiado ✓" : "Copiar"}
        </button>
      </div>
      <pre>{text}</pre>
    </div>
  );
}
