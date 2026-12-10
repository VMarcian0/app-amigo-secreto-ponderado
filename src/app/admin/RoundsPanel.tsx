"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchJson } from "@/lib/client";

type Group = "A" | "B" | "N";
const GROUP_NAMES: Record<Group, string> = { A: "Grupo A", B: "Grupo B", N: "Neutro" };

interface User {
  id: string;
  displayName: string;
  username: string;
}

interface Round {
  id: string;
  name: string;
  status: "draft" | "drawn";
  drawnAt?: string;
  notes: string;
  participants: { userId: string; displayName: string; group: Group; revealed: boolean }[];
  problems: string[];
}

interface TestResult {
  pairs: { giver: string; giverGroup: Group; receiver: string; receiverGroup: Group }[];
  violations: string[];
}

export default function RoundsPanel() {
  const [rounds, setRounds] = useState<Round[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [newName, setNewName] = useState(`Natal ${new Date().getFullYear()}`);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  // userId -> grupo (ou ausente = não participa), edição local antes de salvar
  const [groups, setGroups] = useState<Record<string, Group>>({});
  const [dirty, setDirty] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);
  const [notes, setNotes] = useState("");
  const [notesDirty, setNotesDirty] = useState(false);

  const selected = rounds.find((r) => r.id === selectedId);

  const load = useCallback(async () => {
    const [r, u] = await Promise.all([fetchJson("/api/admin/rounds"), fetchJson("/api/admin/users")]);
    setRounds(r.rounds);
    setUsers(u.users);
    return r.rounds as Round[];
  }, []);

  useEffect(() => {
    load()
      .then((list) => list[0] && setSelectedId((cur) => cur || list[0].id))
      .catch((e) => setError(e.message));
  }, [load]);

  // Quando muda a rodada selecionada, carrega os grupos salvos.
  useEffect(() => {
    if (!selected) return;
    setGroups(Object.fromEntries(selected.participants.map((p) => [p.userId, p.group])));
    setDirty(false);
    setTest(null);
    setNotes(selected.notes ?? "");
    setNotesDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selected?.status]);

  async function run(fn: () => Promise<void>) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const createRound = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { round } = await fetchJson("/api/admin/rounds", { body: { name: newName } });
      await load();
      setSelectedId(round.id);
    });
  };

  const setGroup = (userId: string, value: string) => {
    const next = { ...groups };
    if (value === "") delete next[userId];
    else next[userId] = value as Group;
    setGroups(next);
    setDirty(true);
    setTest(null);
  };

  const setAll = (value: Group) => {
    setGroups(Object.fromEntries(users.map((u) => [u.id, groups[u.id] ?? value])));
    setDirty(true);
    setTest(null);
  };

  const save = () =>
    run(async () => {
      const participants = Object.entries(groups).map(([userId, group]) => ({ userId, group }));
      await fetchJson(`/api/admin/rounds/${selectedId}`, { method: "PATCH", body: { participants } });
      await load();
      setDirty(false);
      setMessage("Participantes salvos.");
    });

  const saveNotes = () =>
    run(async () => {
      await fetchJson(`/api/admin/rounds/${selectedId}`, { method: "PATCH", body: { notes } });
      await load();
      setNotesDirty(false);
      setMessage("Anotações salvas.");
    });

  const testDraw = () =>
    run(async () => {
      const { test } = await fetchJson(`/api/admin/rounds/${selectedId}/draw`, { body: { type: "test" } });
      setTest(test);
    });

  const officialDraw = () => {
    if (!selected) return;
    const typed = prompt(
      `Sorteio OFICIAL da rodada "${selected.name}" com ${selected.participants.length} pessoas.\n` +
        "Depois disso cada pessoa verá quem tirou, e você (admin) NÃO verá os pares.\n\n" +
        "Digite SORTEAR para confirmar:",
    );
    if (typed?.trim().toUpperCase() !== "SORTEAR") return;
    run(async () => {
      await fetchJson(`/api/admin/rounds/${selectedId}/draw`, { body: { type: "official" } });
      await load();
      setTest(null);
      setMessage("Sorteio oficial realizado! Avise a família para entrar no site. 🎉");
    });
  };

  const cancelOfficial = () => {
    const typed = prompt(
      "Cancelar o sorteio oficial apaga o resultado atual (quem já viu vai ver outro nome após um novo sorteio).\n\nDigite CANCELAR para confirmar:",
    );
    if (typed?.trim().toUpperCase() !== "CANCELAR") return;
    run(async () => {
      await fetchJson(`/api/admin/rounds/${selectedId}/cancel`, { body: {} });
      await load();
      setMessage("Sorteio oficial cancelado. A rodada voltou a ser editável.");
    });
  };

  const deleteRound = () => {
    if (!selected || !confirm(`Excluir a rodada "${selected.name}"?`)) return;
    run(async () => {
      await fetchJson(`/api/admin/rounds/${selectedId}`, { method: "DELETE" });
      const list = await load();
      setSelectedId(list[0]?.id ?? "");
    });
  };

  const byGroup = useMemo(() => {
    const res: Record<Group, string[]> = { A: [], B: [], N: [] };
    for (const u of users) if (groups[u.id]) res[groups[u.id]].push(u.displayName);
    return res;
  }, [users, groups]);

  return (
    <>
      <form className="card" onSubmit={createRound}>
        <h2>Nova rodada</h2>
        <div className="row">
          <input style={{ flex: 1, minWidth: 200 }} value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button type="submit" disabled={busy || !newName.trim()}>Criar rodada</button>
        </div>
      </form>

      {rounds.length > 0 && (
        <div className="card">
          <label htmlFor="round">Rodada</label>
          <select id="round" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
            {rounds.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} {r.status === "drawn" ? "— sorteio oficial feito" : "— em preparação"}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}

      {selected && (
        <div className="card">
          <h2>Anotações da rodada</h2>
          <p className="muted">
            Todos os participantes desta rodada veem este texto. Pode editar a qualquer momento, mesmo depois do sorteio.
          </p>
          <textarea
            value={notes}
            maxLength={2000}
            placeholder={"Valor mínimo: R$ 50\nValor máximo: R$ 100\nTroca dos presentes: 24/12, na casa da vó"}
            onChange={(e) => {
              setNotes(e.target.value);
              setNotesDirty(true);
            }}
          />
          <div className="row">
            <button onClick={saveNotes} disabled={busy || !notesDirty}>Salvar anotações</button>
            {notesDirty && <span className="muted">Alterações não salvas</span>}
          </div>
        </div>
      )}

      {selected && selected.status === "draft" && (
        <>
          <div className="card">
            <h2>Participantes e grupos</h2>
            <p className="muted">
              <strong>Grupo A</strong> e <strong>Grupo B</strong> nunca se tiram entre si.{" "}
              <strong>Neutros</strong> podem tirar e ser tirados por qualquer um. Ninguém tira quem o tirou.
            </p>
            {users.length === 0 ? (
              <p>Cadastre as pessoas na aba Participantes primeiro.</p>
            ) : (
              <>
                <div className="row">
                  <span className="muted">Colocar quem está fora como:</span>
                  <button type="button" className="secondary" onClick={() => setAll("A")}>A</button>
                  <button type="button" className="secondary" onClick={() => setAll("B")}>B</button>
                  <button type="button" className="secondary" onClick={() => setAll("N")}>Neutro</button>
                </div>
                <table className="mt">
                  <thead>
                    <tr>
                      <th>Pessoa</th>
                      <th>Grupo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>{u.displayName}</td>
                        <td>
                          <select value={groups[u.id] ?? ""} onChange={(e) => setGroup(u.id, e.target.value)}>
                            <option value="">Não participa</option>
                            <option value="A">Grupo A</option>
                            <option value="B">Grupo B</option>
                            <option value="N">Neutro</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
            <div className="groups mt">
              {(["A", "B", "N"] as Group[]).map((g) => (
                <div key={g}>
                  <span className={`tag ${g}`}>{GROUP_NAMES[g]}</span> ({byGroup[g].length})
                  <ul>{byGroup[g].map((n) => <li key={n}>{n}</li>)}</ul>
                </div>
              ))}
            </div>
            <div className="row mt">
              <button onClick={save} disabled={busy || !dirty}>Salvar participantes</button>
              {dirty && <span className="muted">Alterações não salvas</span>}
            </div>
            {!dirty && selected.problems.length > 0 && (
              <ul className="error">{selected.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            )}
          </div>

          <div className="card">
            <h2>Sorteio</h2>
            <p className="muted">
              Faça quantos sorteios de teste quiser: eles <strong>não são salvos</strong> e ninguém vê.
              Quando estiver tudo certo, faça o sorteio oficial.
            </p>
            <div className="row">
              <button className="secondary" onClick={testDraw} disabled={busy || dirty || selected.participants.length === 0}>
                Sorteio de teste
              </button>
              <button onClick={officialDraw} disabled={busy || dirty || selected.problems.length > 0 || selected.participants.length === 0}>
                Sorteio OFICIAL
              </button>
              <button className="link" onClick={deleteRound} disabled={busy}>Excluir rodada</button>
            </div>
            {dirty && <p className="muted">Salve os participantes antes de sortear.</p>}
            {test && (
              <div className="mt">
                <p className={test.violations.length ? "error" : "success"}>
                  {test.violations.length
                    ? `Problemas: ${test.violations.join(" ")}`
                    : `Teste OK ✓ — ${test.pairs.length} pares, todas as regras respeitadas.`}
                </p>
                <table>
                  <thead>
                    <tr>
                      <th>Quem tirou</th>
                      <th></th>
                      <th>Amigo secreto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {test.pairs.map((p) => (
                      <tr key={p.giver}>
                        <td>{p.giver} <span className={`tag ${p.giverGroup}`}>{p.giverGroup}</span></td>
                        <td>→</td>
                        <td>{p.receiver} <span className={`tag ${p.receiverGroup}`}>{p.receiverGroup}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {selected && selected.status === "drawn" && (
        <div className="card">
          <h2>Sorteio oficial realizado ✓</h2>
          <p className="muted">
            Em {selected.drawnAt ? new Date(selected.drawnAt).toLocaleString("pt-BR") : "-"}. Os pares ficam em
            segredo — nem o admin vê. Cada pessoa entra no site e clica em &quot;Revelar&quot;.
          </p>
          <table>
            <thead>
              <tr>
                <th>Pessoa</th>
                <th>Grupo</th>
                <th>Já viu quem tirou?</th>
              </tr>
            </thead>
            <tbody>
              {selected.participants.map((p) => (
                <tr key={p.userId}>
                  <td>{p.displayName}</td>
                  <td><span className={`tag ${p.group}`}>{GROUP_NAMES[p.group]}</span></td>
                  <td>{p.revealed ? "✓ sim" : "ainda não"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row mt">
            <button className="secondary" onClick={cancelOfficial} disabled={busy}>Cancelar sorteio oficial</button>
          </div>
        </div>
      )}
    </>
  );
}
