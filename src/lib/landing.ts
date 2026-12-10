// Sem dependências de Node: decide para onde a pessoa vai depois de entrar.

export interface LandingRound {
  roundId: string;
  status: "draft" | "drawn";
  drawnAt?: string;
}

/**
 * 1. rodada mais recente com sorteio oficial;
 * 2. senão, a primeira em preparação (a lista já vem da mais nova para a mais antiga);
 * 3. senão, a página inicial.
 */
export function pickLandingPath(rounds: LandingRound[]): string {
  const drawn = rounds
    .filter((r) => r.status === "drawn")
    .sort((a, b) => (b.drawnAt ?? "").localeCompare(a.drawnAt ?? ""));
  const target = drawn[0] ?? rounds.find((r) => r.status === "draft");
  return target ? `/rodada/${target.roundId}` : "/";
}
