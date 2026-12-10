"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchJson, goToLanding, logout } from "@/lib/client";
import { EMPTY_PROFILE, NOTES_MAX, SHIRT_SIZES, SHORT_FIELD_MAX, type Profile } from "@/lib/profile";

function ProfileForm() {
  const isNew = useSearchParams().get("novo") === "1";
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchJson("/api/me/profile")
      .then((d) => setProfile(d.profile))
      .catch((e) => setError(e.message));
  }, []);

  const set = (field: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setSaved(false);
    setProfile({ ...(profile ?? EMPTY_PROFILE), [field]: e.target.value });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const d = await fetchJson("/api/me/profile", { method: "PUT", body: profile });
      setProfile(d.profile);
      if (isNew) await goToLanding();
      else setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (!profile) return error ? <p className="error">{error}</p> : null;

  return (
    <form className="card" onSubmit={submit}>
      <h2>Minhas informações</h2>
      <p className="muted">
        {isNew ? "Senha criada! ✓ Agora conte um pouco sobre você. " : ""}
        Quem tirar você vai ver essas informações. Tudo é opcional e dá para mudar depois.
      </p>
      <label htmlFor="shirt">Tamanho de camiseta</label>
      <select id="shirt" value={profile.shirtSize} onChange={set("shirtSize")}>
        <option value="">Não informado</option>
        <optgroup label="Infantil">
          {SHIRT_SIZES.filter((s) => /^\d/.test(s)).map((s) => <option key={s} value={s}>{s}</option>)}
        </optgroup>
        <optgroup label="Adulto">
          {SHIRT_SIZES.filter((s) => !/^\d/.test(s)).map((s) => <option key={s} value={s}>{s}</option>)}
        </optgroup>
      </select>
      <label htmlFor="flip">Número do chinelo</label>
      <input id="flip" inputMode="text" placeholder="ex.: 37/38" maxLength={SHORT_FIELD_MAX} value={profile.flipFlopSize} onChange={set("flipFlopSize")} />
      <label htmlFor="shoe">Número do tênis / sapato</label>
      <input id="shoe" inputMode="text" placeholder="ex.: 38" maxLength={SHORT_FIELD_MAX} value={profile.shoeSize} onChange={set("shoeSize")} />
      <label htmlFor="notes">Gostos e sugestões de presente</label>
      <textarea
        id="notes"
        maxLength={NOTES_MAX}
        placeholder={"Gosto de: café, livros de suspense...\nNão gosto de: perfume doce...\nSugestões: ..."}
        value={profile.notes}
        onChange={set("notes")}
      />
      {error && <p className="error">{error}</p>}
      {saved && <p className="success">Informações salvas ✓</p>}
      <div className="row mt">
        <button type="submit" disabled={loading}>{loading ? "Salvando..." : isNew ? "Salvar e continuar" : "Salvar"}</button>
        {isNew && (
          <button type="button" className="link" onClick={() => goToLanding()}>
            Pular por enquanto
          </button>
        )}
      </div>
    </form>
  );
}

export default function ProfilePage() {
  return (
    <main className="container narrow">
      <header className="top">
        <h1>🎁 Amigo Secreto</h1>
        <div className="row">
          <a className="btn secondary" href="/">Voltar</a>
          <button className="link" onClick={logout}>Sair</button>
        </div>
      </header>
      <Suspense>
        <ProfileForm />
      </Suspense>
    </main>
  );
}
