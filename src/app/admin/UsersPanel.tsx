"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchJson } from "@/lib/client";
import { credentialsText, type CredentialInfo } from "@/lib/credentials-text";
import CopyBox from "./CopyBox";

interface User {
  id: string;
  username: string;
  displayName: string;
  isAdmin: boolean;
  mustChangePassword: boolean;
}

export default function UsersPanel({ onChange }: { onChange: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [text, setText] = useState("");
  const [credentials, setCredentials] = useState<CredentialInfo[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [siteUrl, setSiteUrl] = useState("");

  const load = useCallback(() => {
    fetchJson("/api/admin/users")
      .then((d) => setUsers(d.users))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    setSiteUrl(window.location.origin);
    load();
  }, [load]);

  async function run(fn: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await fn();
      load();
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { created } = await fetchJson("/api/admin/users", { body: { text } });
      setCredentials((c) => [...created, ...c]);
      setText("");
    });
  };

  const reset = (u: User) => {
    if (!confirm(`Gerar uma nova senha para ${u.displayName}? A senha atual deixa de funcionar.`)) return;
    run(async () => {
      const { credential } = await fetchJson(`/api/admin/users/${u.id}/reset-password`, { body: {} });
      setCredentials((c) => [credential, ...c]);
    });
  };

  const remove = (u: User) => {
    if (!confirm(`Excluir ${u.displayName}?`)) return;
    run(() => fetchJson(`/api/admin/users/${u.id}`, { method: "DELETE" }));
  };

  const toggleAdmin = (u: User) =>
    run(() => fetchJson(`/api/admin/users/${u.id}`, { method: "PATCH", body: { isAdmin: !u.isAdmin } }));

  const allText = credentials.map((c) => credentialsText(c, siteUrl)).join("\n\n");

  return (
    <>
      <form className="card" onSubmit={create}>
        <h2>Cadastrar pessoas</h2>
        <label htmlFor="names">Um nome completo por linha</label>
        <textarea
          id="names"
          placeholder={"João da Silva\nMaria Souza\nAna Paula Oliveira"}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="muted">
          O usuário será <code>primeironome.ultimosobrenome</code> (sem acentos) e uma senha inicial será gerada.
        </p>
        <button type="submit" disabled={busy || !text.trim()}>Cadastrar</button>
        {error && <p className="error">{error}</p>}
      </form>

      {credentials.length > 0 && (
        <div className="card">
          <h2>Logins gerados</h2>
          <p className="muted">
            Copie e mande para cada pessoa. <strong>As senhas só aparecem agora</strong> — se perder, gere uma nova.
          </p>
          <CopyBox text={allText} />
          <details className="mt">
            <summary>Copiar individualmente</summary>
            {credentials.map((c, i) => (
              <div key={`${c.username}-${i}`} className="mt">
                <strong>{c.displayName}</strong>
                <CopyBox text={credentialsText(c, siteUrl)} />
              </div>
            ))}
          </details>
          <div className="mt">
            <button className="secondary" onClick={() => setCredentials([])}>Limpar da tela</button>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Pessoas cadastradas ({users.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Nome</th>
              <th>Usuário</th>
              <th>Situação</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  {u.displayName} {u.isAdmin && <span className="tag N">admin</span>}
                </td>
                <td><code>{u.username}</code></td>
                <td className="muted">{u.mustChangePassword ? "aguardando 1º acesso" : "ativo"}</td>
                <td>
                  <div className="row">
                    <button className="secondary" disabled={busy} onClick={() => reset(u)}>Nova senha</button>
                    <button className="secondary" disabled={busy} onClick={() => toggleAdmin(u)}>
                      {u.isAdmin ? "Tirar admin" : "Tornar admin"}
                    </button>
                    <button className="secondary" disabled={busy} onClick={() => remove(u)}>Excluir</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
