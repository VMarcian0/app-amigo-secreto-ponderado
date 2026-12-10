// Informações que cada pessoa preenche sobre si. Sem dependências de Node:
// usado no servidor (validação) e no navegador (formulário).

export const SHIRT_SIZES = [
  "2", "4", "6", "8", "10", "12", "14", "16",
  "PP", "P", "M", "G", "GG", "XG", "XGG",
] as const;

export const SHORT_FIELD_MAX = 10;
export const NOTES_MAX = 1000;

export interface Profile {
  shirtSize: string;
  flipFlopSize: string;
  shoeSize: string;
  notes: string;
}

export const EMPTY_PROFILE: Profile = { shirtSize: "", flipFlopSize: "", shoeSize: "", notes: "" };

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

/**
 * Limpa o que veio do formulário. Lança erro só para tamanho de camiseta fora
 * da lista; o resto é cortado no limite.
 */
export function normalizeProfile(input: unknown): Profile {
  const data = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const shirtSize = text(data.shirtSize, 5).toUpperCase();
  if (shirtSize && !(SHIRT_SIZES as readonly string[]).includes(shirtSize))
    throw new Error("Tamanho de camiseta inválido.");
  return {
    shirtSize,
    flipFlopSize: text(data.flipFlopSize, SHORT_FIELD_MAX),
    shoeSize: text(data.shoeSize, SHORT_FIELD_MAX),
    notes: text(data.notes, NOTES_MAX),
  };
}

/** Garante todos os campos (perfis antigos ou vazios). */
export function withDefaults(profile: Partial<Profile> | undefined | null): Profile {
  return { ...EMPTY_PROFILE, ...(profile ?? {}) };
}
