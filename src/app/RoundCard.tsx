"use client";

import { useState } from "react";
import { fetchJson } from "@/lib/client";
import type { Profile } from "@/lib/profile";

export interface MyRound {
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

/** Card de uma rodada: revelar quem tirou, informações da pessoa e anotações. */
export default function RoundCard({ round, link }: { round: MyRound; link?: boolean }) {
  const [shown, setShown] = useState(false);

  function toggle() {
    const next = !shown;
    setShown(next);
    if (next) fetchJson("/api/me/reveal", { body: { roundId: round.roundId } }).catch(() => {});
  }

  return (
    <div className="card">
      <h2>{link ? <a href={`/rodada/${round.roundId}`}>{round.roundName}</a> : round.roundName}</h2>
      {round.receiver ? (
        <>
          <p>Seu amigo secreto é:</p>
          <div className="secret">{shown ? round.receiver.name : "🎁 ? ? ? 🎁"}</div>
          {shown && <ReceiverInfo profile={round.receiver.profile} />}
          <button onClick={toggle}>{shown ? "Esconder" : "Revelar"}</button>
          <p className="muted">Não conte para ninguém! 🤫</p>
        </>
      ) : (
        <p>O sorteio ainda não foi realizado. Volte mais tarde! 🎄</p>
      )}
      <Notes notes={round.notes} />
    </div>
  );
}
