"use client";

import { useEffect, useState } from "react";
import { fetchJson, logout } from "@/lib/client";

interface Assignment {
  roundId: string;
  roundName: string;
  receiverName: string;
}

export default function HomePage() {
  const [user, setUser] = useState<{ displayName: string; isAdmin: boolean } | null>(null);
  const [assignments, setAssignments] = useState<Assignment[] | null>(null);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    fetchJson("/api/me/assignments")
      .then((d) => {
        setUser(d.user);
        setAssignments(d.assignments);
      })
      .catch((e) => setError(e.message));
  }, []);

  function toggle(a: Assignment) {
    const next = !shown[a.roundId];
    setShown({ ...shown, [a.roundId]: next });
    if (next) fetchJson("/api/me/reveal", { body: { roundId: a.roundId } }).catch(() => {});
  }

  return (
    <main className="container narrow">
      <header className="top">
        <h1>🎁 Amigo Secreto</h1>
        <div className="row">
          {user?.isAdmin && <a className="btn secondary" href="/admin">Painel admin</a>}
          <a className="btn secondary" href="/trocar-senha">Trocar senha</a>
          <button className="link" onClick={logout}>Sair</button>
        </div>
      </header>
      {error && <p className="error">{error}</p>}
      {user && <p>Olá, <strong>{user.displayName}</strong>!</p>}
      {assignments && assignments.length === 0 && (
        <div className="card">
          <p>O sorteio ainda não foi realizado. Volte mais tarde! 🎄</p>
        </div>
      )}
      {assignments?.map((a) => (
        <div className="card" key={a.roundId}>
          <h2>{a.roundName}</h2>
          <p>Seu amigo secreto é:</p>
          <div className="secret">{shown[a.roundId] ? a.receiverName : "🎁 ? ? ? 🎁"}</div>
          <button onClick={() => toggle(a)}>{shown[a.roundId] ? "Esconder" : "Revelar"}</button>
          <p className="muted">Não conte para ninguém! 🤫</p>
        </div>
      ))}
    </main>
  );
}
