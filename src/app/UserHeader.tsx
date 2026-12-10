"use client";

import { logout } from "@/lib/client";

export default function UserHeader({ isAdmin, showHome }: { isAdmin?: boolean; showHome?: boolean }) {
  return (
    <header className="top">
      <h1>🎁 Amigo Secreto</h1>
      <div className="row">
        {showHome && <a className="btn secondary" href="/">Todas as rodadas</a>}
        {isAdmin && <a className="btn secondary" href="/admin">Painel admin</a>}
        <a className="btn secondary" href="/perfil">Minhas informações</a>
        <a className="btn secondary" href="/trocar-senha">Trocar senha</a>
        <button className="link" onClick={logout}>Sair</button>
      </div>
    </header>
  );
}
