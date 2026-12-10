"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchJson } from "@/lib/client";

function MagicLogin() {
  const token = useSearchParams().get("t") ?? "";
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // O link só é usado quando a pessoa clica (a prévia do WhatsApp não gasta o link).
  async function enter() {
    setError("");
    setLoading(true);
    try {
      await fetchJson("/api/auth/magic", { body: { token } });
      window.location.href = "/trocar-senha";
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h2>Olá! 👋</h2>
      {token ? (
        <>
          <p>Este é o seu link de acesso ao amigo secreto da família. Clique para entrar e criar sua senha.</p>
          <button onClick={enter} disabled={loading}>{loading ? "Entrando..." : "Entrar"}</button>
        </>
      ) : (
        <p>Link incompleto. Confira se copiou o link inteiro.</p>
      )}
      {error && <p className="error">{error}</p>}
      <p className="muted mt">
        Já criou sua senha? <a href="/login">Entre com usuário e senha</a>.
      </p>
    </div>
  );
}

export default function EnterPage() {
  return (
    <main className="container narrow">
      <header className="top">
        <h1>🎁 Amigo Secreto da Família</h1>
      </header>
      <Suspense>
        <MagicLogin />
      </Suspense>
    </main>
  );
}
