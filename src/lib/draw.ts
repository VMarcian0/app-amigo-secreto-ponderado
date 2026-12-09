/**
 * Lógica pura do sorteio de amigo secreto.
 *
 * Regras:
 *  - Ninguém tira a si mesmo.
 *  - Cada pessoa dá exatamente um presente e recebe exatamente um.
 *  - Grupo A nunca tira grupo B e grupo B nunca tira grupo A.
 *    Neutros (N) podem tirar e ser tirados por qualquer um.
 *  - Sem pares recíprocos: se X tirou Y, Y não pode tirar X.
 */

export type Group = "A" | "B" | "N";

export interface Participant {
  id: string;
  group: Group;
}

export interface Pair {
  giverId: string;
  receiverId: string;
}

export type Rng = () => number;

export const GROUP_LABELS: Record<Group, string> = {
  A: "Grupo A",
  B: "Grupo B",
  N: "Neutro",
};

export function isGroup(value: unknown): value is Group {
  return value === "A" || value === "B" || value === "N";
}

/** Um membro de `giver` pode tirar um membro de `receiver`? */
export function canGive(giver: Group, receiver: Group): boolean {
  if (giver === "A" && receiver === "B") return false;
  if (giver === "B" && receiver === "A") return false;
  return true;
}

/**
 * Quantas "ligações" com neutros um núcleo fechado (A ou B) de `size` pessoas
 * precisa, no mínimo, para fechar o sorteio sem pares recíprocos.
 *  - 0 pessoas: nenhuma.
 *  - 1 pessoa: dá para um neutro e recebe de outro neutro.
 *  - 2 pessoas: no máximo X→Y dentro do grupo; Y dá para neutro e X recebe de neutro.
 *  - 3+ pessoas: podem fechar um ciclo entre si.
 */
function neutralsNeeded(size: number): number {
  if (size === 1 || size === 2) return 1;
  return 0;
}

/**
 * Verificações rápidas com mensagens claras. Retorna a lista de problemas
 * (vazia = provavelmente possível; a busca do sorteio é a verificação final).
 */
export function checkFeasibility(participants: Participant[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const p of participants) {
    if (!isGroup(p.group)) errors.push(`Grupo inválido para o participante ${p.id}.`);
    if (ids.has(p.id)) errors.push(`Participante repetido: ${p.id}.`);
    ids.add(p.id);
  }
  if (errors.length) return errors;

  const count = { A: 0, B: 0, N: 0 };
  for (const p of participants) count[p.group]++;
  const total = participants.length;

  if (total < 3) {
    errors.push("São necessárias pelo menos 3 pessoas (com 2 o sorteio seria recíproco).");
    return errors;
  }

  for (const g of ["A", "B"] as const) {
    // Sozinho no grupo: dá para um neutro e recebe de OUTRO neutro (senão seria recíproco).
    if (count[g] === 1 && count.N < 2)
      errors.push(`Quem está sozinho no ${GROUP_LABELS[g]} precisa de pelo menos 2 neutros no sorteio.`);
  }
  if (errors.length) return errors;

  const needed = neutralsNeeded(count.A) + neutralsNeeded(count.B);
  if (needed > count.N) {
    if (count.N === 0) {
      errors.push(
        "Sem neutros, cada grupo (A e B) precisa ter 0 ou pelo menos 3 pessoas.",
      );
    } else {
      errors.push(
        `Neutros insuficientes: grupos A/B com 1 ou 2 pessoas precisam de neutros para fechar o sorteio (necessário: ${needed}, há ${count.N}).`,
      );
    }
  }
  return errors;
}

export class DrawError extends Error {}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface SearchResult {
  pairs: Pair[] | null;
  exhausted: boolean; // true = espaço de busca percorrido por completo
}

function search(participants: Participant[], rng: Rng, maxNodes: number): SearchResult {
  const n = participants.length;
  // Doadores com menos opções primeiro (A/B pequenos), desempate aleatório.
  const optionsCount = (p: Participant) =>
    participants.filter((r) => r.id !== p.id && canGive(p.group, r.group)).length;
  const givers = shuffle(participants, rng)
    .map((p) => ({ p, k: optionsCount(p) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.p);

  const receiverOf = new Map<string, string>(); // doador -> receptor
  const taken = new Set<string>(); // receptores já escolhidos
  let nodes = 0;
  let aborted = false;

  const dfs = (idx: number): boolean => {
    if (idx === n) return true;
    if (++nodes > maxNodes) {
      aborted = true;
      return false;
    }
    const giver = givers[idx];
    const candidates = shuffle(participants, rng);
    for (const r of candidates) {
      if (r.id === giver.id) continue;
      if (taken.has(r.id)) continue;
      if (!canGive(giver.group, r.group)) continue;
      if (receiverOf.get(r.id) === giver.id) continue; // recíproco
      receiverOf.set(giver.id, r.id);
      taken.add(r.id);
      if (dfs(idx + 1)) return true;
      receiverOf.delete(giver.id);
      taken.delete(r.id);
      if (aborted) return false;
    }
    return false;
  };

  const ok = dfs(0);
  if (ok) {
    return {
      pairs: participants.map((p) => ({ giverId: p.id, receiverId: receiverOf.get(p.id)! })),
      exhausted: false,
    };
  }
  return { pairs: null, exhausted: !aborted };
}

export interface DrawOptions {
  rng?: Rng;
  maxNodesPerAttempt?: number;
  maxAttempts?: number;
}

/**
 * Executa o sorteio. Lança DrawError se for impossível com as regras.
 * Os pares são devolvidos na mesma ordem dos participantes de entrada.
 */
export function drawSecretSanta(participants: Participant[], options: DrawOptions = {}): Pair[] {
  const { rng = Math.random, maxNodesPerAttempt = 200_000, maxAttempts = 20 } = options;
  const problems = checkFeasibility(participants);
  if (problems.length) throw new DrawError(problems.join(" "));

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const result = search(participants, rng, maxNodesPerAttempt);
    if (result.pairs) {
      const errors = validateDraw(participants, result.pairs);
      if (errors.length) throw new DrawError(`Erro interno no sorteio: ${errors.join(" ")}`);
      return result.pairs;
    }
    if (result.exhausted) break;
  }
  throw new DrawError(
    "Não existe sorteio possível com essa divisão de grupos. Tente mover alguém para Neutro ou adicionar participantes.",
  );
}

/** Confere todas as regras de um resultado. Retorna a lista de violações. */
export function validateDraw(participants: Participant[], pairs: Pair[]): string[] {
  const errors: string[] = [];
  const byId = new Map(participants.map((p) => [p.id, p]));
  const gives = new Map<string, string>();
  const receivedCount = new Map<string, number>();

  for (const { giverId, receiverId } of pairs) {
    const giver = byId.get(giverId);
    const receiver = byId.get(receiverId);
    if (!giver || !receiver) {
      errors.push(`Par com participante desconhecido: ${giverId} -> ${receiverId}.`);
      continue;
    }
    if (gives.has(giverId)) errors.push(`${giverId} tirou mais de uma pessoa.`);
    gives.set(giverId, receiverId);
    receivedCount.set(receiverId, (receivedCount.get(receiverId) ?? 0) + 1);
    if (giverId === receiverId) errors.push(`${giverId} tirou a si mesmo.`);
    if (!canGive(giver.group, receiver.group))
      errors.push(`${giverId} (${giver.group}) não pode tirar ${receiverId} (${receiver.group}).`);
  }

  for (const p of participants) {
    if (!gives.has(p.id)) errors.push(`${p.id} não tirou ninguém.`);
    const c = receivedCount.get(p.id) ?? 0;
    if (c !== 1) errors.push(`${p.id} foi tirado ${c} vezes.`);
  }

  for (const [giverId, receiverId] of gives) {
    if (giverId < receiverId && gives.get(receiverId) === giverId)
      errors.push(`Par recíproco: ${giverId} <-> ${receiverId}.`);
  }
  return errors;
}

/** RNG determinístico (mulberry32) — útil para testes reproduzíveis. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
