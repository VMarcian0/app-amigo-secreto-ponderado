"use client";

import { useEffect, useState } from "react";
import { logout } from "@/lib/client";
import UsersPanel from "./UsersPanel";
import RoundsPanel from "./RoundsPanel";

export default function AdminPage() {
  const [tab, setTab] = useState<"users" | "rounds">("users");
  // Recarrega as rodadas quando usuários mudam.
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (window.location.hash === "#rodadas") setTab("rounds");
  }, []);

  return (
    <main className="container">
      <header className="top">
        <h1>🎁 Painel do administrador</h1>
        <div className="row">
          <a className="btn secondary" href="/">Meu amigo secreto</a>
          <button className="link" onClick={logout}>Sair</button>
        </div>
      </header>
      <div className="tabs">
        <button className={tab === "users" ? "active" : ""} onClick={() => setTab("users")}>
          1. Participantes
        </button>
        <button className={tab === "rounds" ? "active" : ""} onClick={() => setTab("rounds")}>
          2. Rodadas e sorteio
        </button>
      </div>
      {tab === "users" ? (
        <UsersPanel onChange={() => setVersion((v) => v + 1)} />
      ) : (
        <RoundsPanel key={version} />
      )}
    </main>
  );
}
