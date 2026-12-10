"use client";

import { useEffect, useState } from "react";
import { fetchJson } from "@/lib/client";
import RoundCard, { type MyRound } from "./RoundCard";
import UserHeader from "./UserHeader";

export default function HomePage() {
  const [user, setUser] = useState<{ displayName: string; isAdmin: boolean } | null>(null);
  const [rounds, setRounds] = useState<MyRound[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchJson("/api/me/rounds")
      .then((d) => {
        setUser(d.user);
        setRounds(d.rounds);
      })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <main className="container narrow">
      <UserHeader isAdmin={user?.isAdmin} />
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
      {rounds?.map((r) => <RoundCard key={r.roundId} round={r} link={rounds.length > 1} />)}
    </main>
  );
}
