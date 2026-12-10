"use client";

import { useState } from "react";
import { fetchJson, goToLanding } from "@/lib/client";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { user } = await fetchJson("/api/auth/login", { body: { username, password } });
      if (user.mustChangePassword) window.location.href = "/trocar-senha";
      else await goToLanding();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <main className="container narrow">
      <header className="top">
        <h1>🎁 Amigo Secreto da Família</h1>
      </header>
      <form className="card" onSubmit={submit}>
        <h2>Entrar</h2>
        <label htmlFor="username">Usuário</label>
        <input
          id="username"
          placeholder="nome.sobrenome"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <label htmlFor="password">Senha</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="error">{error}</p>}
        <div className="mt">
          <button type="submit" disabled={loading}>
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </div>
        <p className="muted">Esqueceu a senha? Peça para o administrador gerar uma nova.</p>
      </form>
    </main>
  );
}
