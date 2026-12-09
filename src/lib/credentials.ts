import { randomInt } from "node:crypto";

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

const WORDS = [
  "abacaxi", "banana", "caju", "estrela", "floco", "girafa", "jabuti", "laranja",
  "manga", "neve", "panda", "pinheiro", "presente", "rena", "sino", "tigre",
  "uva", "vela", "zebra", "trenzinho", "biscoito", "canela", "cometa", "gengibre",
];

/** Senha inicial fácil de ditar: palavra-1234. */
export function generateInitialPassword(): string {
  const word = WORDS[randomInt(WORDS.length)];
  const digits = String(randomInt(10000)).padStart(4, "0");
  return `${word}-${digits}`;
}

export const MIN_PASSWORD_LENGTH = 6;

export function validateNewPassword(password: string, current?: string): string | null {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH)
    return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (password.length > 200) return "Senha longa demais.";
  if (current !== undefined && password === current)
    return "A nova senha precisa ser diferente da senha atual.";
  return null;
}

export { credentialsText, type CredentialInfo } from "./credentials-text";
