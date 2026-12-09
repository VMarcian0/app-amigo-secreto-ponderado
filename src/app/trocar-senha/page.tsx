"use client";

import { useState } from "react";
import { fetchJson, logout } from "@/lib/client";

export default function ChangePasswordPage() {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirm) return setError("A confirmação não confere com a nova senha.");
    setLoading(true);
    try {
      await fetchJson("/api/auth/change-password", { body: { currentPassword, newPassword } });
      window.location.href = "/";
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <main className="container narrow">
      <header className="top">
        <h1>🎁 Amigo Secreto</h1>
        <button className="link" onClick={logout}>Sair</button>
      </header>
      <form className="card" onSubmit={submit}>
        <h2>Crie sua senha</h2>
        <p className="muted">Troque a senha inicial por uma que só você saiba (mínimo 6 caracteres).</p>
        <label htmlFor="cur">Senha atual (a que você recebeu)</label>
        <input id="cur" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required />
        <label htmlFor="new">Nova senha</label>
        <input id="new" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNew(e.target.value)} required minLength={6} />
        <label htmlFor="conf">Repita a nova senha</label>
        <input id="conf" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={6} />
        {error && <p className="error">{error}</p>}
        <div className="mt">
          <button type="submit" disabled={loading}>{loading ? "Salvando..." : "Salvar senha"}</button>
        </div>
      </form>
    </main>
  );
}
