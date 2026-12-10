"use client";

import { pickLandingPath } from "./landing";

/** fetch + JSON com mensagem de erro em português. */
export async function fetchJson<T = any>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(url, {
    method: init?.method ?? (init?.body !== undefined ? "POST" : "GET"),
    headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  // Sessão expirada: volta para o login. Rotas de autenticação mostram o próprio erro.
  if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth/")) {
    window.location.href = "/login";
  }
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data as T;
}

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
  window.location.href = "/login";
}

/** Depois de entrar: vai para a rodada da pessoa (ou para a página inicial). */
export async function goToLanding() {
  let path = "/";
  try {
    const { rounds } = await fetchJson("/api/me/rounds");
    path = pickLandingPath(rounds);
  } catch {
    // Em caso de erro, a página inicial lista tudo.
  }
  window.location.href = path;
}
