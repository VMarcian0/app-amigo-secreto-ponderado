import { createHash, randomBytes } from "node:crypto";

/** Remove acentos, deixa minúsculo e mantém só letras e números. */
export function normalizePart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Palavras de ligação que não devem virar sobrenome. */
const CONNECTORS = new Set(["da", "de", "do", "das", "dos", "e", "di", "du"]);

export interface ParsedName {
  displayName: string;
  username: string;
}

/**
 * "João da Silva Souza" -> { displayName: "João da Silva Souza", username: "joao.souza" }
 * Usa o primeiro nome e o último sobrenome.
 */
export function parseFullName(fullName: string): ParsedName {
  const displayName = fullName.trim().replace(/\s+/g, " ");
  const words = displayName
    .split(" ")
    .map(normalizePart)
    .filter((w) => w.length > 0);
  if (words.length === 0) throw new Error("Nome vazio.");
  const first = words[0];
  const rest = words.slice(1).filter((w) => !CONNECTORS.has(w));
  const last = rest.length ? rest[rest.length - 1] : "";
  return { displayName, username: last ? `${first}.${last}` : first };
}

/** Se o usuário já existe, acrescenta 2, 3, ... (joao.silva2). */
export function uniqueUsername(base: string, existing: Iterable<string>): string {
  const taken = new Set(existing);
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}${i}`)) i++;
  return `${base}${i}`;
}

/** Normaliza o que a pessoa digita no login. */
export function normalizeUsername(value: string): string {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Validade do link mágico de acesso. */
export const MAGIC_LINK_DAYS = 30;

/** Token do link mágico (vai na URL) e o hash que fica guardado no banco. */
export function generateMagicToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashMagicToken(token) };
}

export function hashMagicToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const MIN_PASSWORD_LENGTH = 4;

/** Senha simples: só um tamanho mínimo. */
export function validateNewPassword(password: unknown): string | null {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH)
    return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (password.length > 200) return "Senha longa demais.";
  return null;
}

export { credentialsText, type CredentialInfo } from "./credentials-text";
