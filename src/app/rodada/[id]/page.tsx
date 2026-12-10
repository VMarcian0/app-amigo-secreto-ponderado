"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { fetchJson } from "@/lib/client";
import RoundCard, { type MyRound } from "../../RoundCard";
import UserHeader from "../../UserHeader";

export default function RoundPage() {
  const { id } = useParams<{ id: string }>();
  const [user, setUser] = useState<{ displayName: string; isAdmin: boolean } | null>(null);
  const [round, setRound] = useState<MyRound | null>(null);
  const [roundCount, setRoundCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchJson(`/api/me/rounds/${id}`)
      .then((d) => {
        setUser(d.user);
        setRound(d.round);
        setRoundCount(d.roundCount);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  return (
    <main className="container narrow">
      <UserHeader isAdmin={user?.isAdmin} showHome={roundCount > 1 || !!error} />
      {error && <p className="error">{error}</p>}
      {user && <p>Olá, <strong>{user.displayName}</strong>!</p>}
      {round && <RoundCard round={round} />}
    </main>
  );
}
