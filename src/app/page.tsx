"use client";

import { useEffect, useState } from "react";
import { fetchJson, logout } from "@/lib/client";
import type { Profile } from "@/lib/profile";

interface MyRound {
  roundId: string;
  roundName: string;
  status: "draft" | "drawn";
  notes: string;
  receiver?: { name: string; profile: Profile };
}

function show(value: string) {
  return value ? value : <span className="muted">não informado</span>;
}

function ReceiverInfo({ profile }: { profile: Profile }) {
  return (
    <div className="info">
      <p><strong>Camiseta:</strong> {show(profile.shirtSize)}</p>
      <p><strong>Chinelo:</strong> {show(profile.flipFlopSize)}</p>
      <p><strong>Tênis / sapato:</strong> {show(profile.shoeSize)}</p>
      {profile.notes && (
        <>
          <p><strong>Gostos e sugestões:</strong></p>
          <p className="pre">{profile.notes}</p>
        </>
      )}
    </div>
  );
}

function Notes({ notes }: { notes: string }) {
  if (!notes) return null;
  return (
    <div className="notes">
      <strong>📌 Combinados da rodada</strong>
      <p className="pre">{notes}</p>
    </div>
  );
}

export default function HomePage() {
  const [user, setUser] = useState<{ displayName: string; isAdmin: boolean } | null>(null);
  const [rounds, setRounds] = useState<MyRound[] | null>(null);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    fetchJson("/api/me/rounds")
      .then((d) => {
        setUser(d.user);
        setRounds(d.rounds);
      })
      .catch((e) => setError(e.message));
  }, []);

  function toggle(r: MyRound) {
    const next = !shown[r.roundId];
    setShown({ ...shown, [r.roundId]: next });
    if (next) fetchJson("/api/me/reveal", { body: { roundId: r.roundId } }).catch(() => {});
  }

  return (
    <main className="container narrow">
      <header className="top">
        <h1>🎁 Amigo Secreto</h1>
        <div className="row">
          {user?.isAdmin && <a className="btn secondary" href="/admin">Painel admin</a>}
          <a className="btn secondary" href="/perfil">Minhas informações</a>
          <a className="btn secondary" href="/trocar-senha">Trocar senha</a>
          <button className="link" onClick={logout}>Sair</button>
        </div>
      </header>
      {error && <p className="error">{error}</p>}
      {user && <p>Olá, <strong>{user.displayName}</strong>!</p>}
      {rounds && rounds.length === 0 && (
        <div className="card">
          <p>Você ainda não está em nenhuma rodada. Volte mais tarde! 🎄</p>
          <p className="muted">
            Enquanto isso, preencha <a href="/perfil">suas informações</a> (tamanhos e sugestões de presente).
          </p>
        </div>
      )}
      {rounds?.map((r) => (
        <div className="card" key={r.roundId}>
          <h2>{r.roundName}</h2>
          {r.receiver ? (
            <>
              <p>Seu amigo secreto é:</p>
              <div className="secret">{shown[r.roundId] ? r.receiver.name : "🎁 ? ? ? 🎁"}</div>
              {shown[r.roundId] && <ReceiverInfo profile={r.receiver.profile} />}
              <button onClick={() => toggle(r)}>{shown[r.roundId] ? "Esconder" : "Revelar"}</button>
              <p className="muted">Não conte para ninguém! 🤫</p>
            </>
          ) : (
            <p>O sorteio ainda não foi realizado. Volte mais tarde! 🎄</p>
          )}
          <Notes notes={r.notes} />
        </div>
      ))}
    </main>
  );
}
