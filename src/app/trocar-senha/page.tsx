"use client";

import { useEffect, useState } from "react";
import { fetchJson, logout } from "@/lib/client";

export default function ChangePasswordPage() {
  // Primeiro acesso (entrou pelo link): não pede a senha atual.
  const [firstAccess, setFirstAccess] = useState<boolean | null>(null);
  const [username, setUsername] = useState("");
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchJson("/api/auth/me")
      .then((d) => {
        setFirstAccess(d.user.mustChangePassword);
        setUsername(d.user.username);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirm) return setError("As duas senhas não são iguais.");
    setLoading(true);
    try {
      await fetchJson("/api/auth/change-password", { body: { currentPassword, newPassword } });
      window.location.href = firstAccess ? "/perfil?novo=1" : "/";
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <main className="container narrow">
      <header className="top">
        <h1>🎁 Amigo Secreto</h1>
        <div className="row">
          {firstAccess === false && <a className="btn secondary" href="/">Voltar</a>}
          <button className="link" onClick={logout}>Sair</button>
        </div>
      </header>
      {firstAccess !== null && (
        <form className="card" onSubmit={submit}>
          <h2>{firstAccess ? "Crie sua senha" : "Trocar senha"}</h2>
          {firstAccess && (
            <p className="muted">
              Nas próximas vezes você entra com o usuário <strong>{username}</strong> e esta senha.
              Pode ser simples (mínimo 4 caracteres).
            </p>
          )}
          {/* Ajuda o gerenciador de senhas do navegador a salvar usuário + senha. */}
          <input type="hidden" name="username" autoComplete="username" value={username} readOnly />
          {!firstAccess && (
            <>
              <label htmlFor="cur">Senha atual</label>
              <input id="cur" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required />
            </>
          )}
          <label htmlFor="new">{firstAccess ? "Senha" : "Nova senha"}</label>
          <input id="new" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNew(e.target.value)} required minLength={4} />
          <label htmlFor="conf">Repita a senha</label>
          <input id="conf" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={4} />
          {error && <p className="error">{error}</p>}
          <div className="mt">
            <button type="submit" disabled={loading}>{loading ? "Salvando..." : "Salvar senha"}</button>
          </div>
        </form>
      )}
      {firstAccess === null && error && <p className="error">{error}</p>}
    </main>
  );
}
